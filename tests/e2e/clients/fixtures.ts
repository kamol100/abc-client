import { test as base, expect, type Browser, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { z } from "zod";
// Independent transport contract: do not reuse application validators as the test oracle.
const RefSchema = z.object({ id: z.coerce.number(), name: z.string() }).passthrough();
const ClientRowSchema = z.object({
  id: z.string(), uuid: z.string().optional(), name: z.string(),
  pppoe_username: z.string().nullable().optional(), phone: z.string().nullable().optional(),
  ip_address: z.string().nullable().optional(), package: RefSchema.nullable().optional(),
  network: RefSchema.nullable().optional(), billing_term: z.string().nullable().optional(),
  billing_type: z.string().nullable().optional(), payment_deadline: z.union([z.number(), z.string(), z.null()]).optional(),
}).passthrough();
import { isolatedFixtures, type TenantName } from "@/tests/e2e/clients/environment";

import { authenticateStaff, authenticatedStaffPage } from "@/tests/e2e/helpers/staff-session";
const ListSchema = z.object({ data: z.array(ClientRowSchema), pagination: z.object({ total: z.coerce.number(), total_pages: z.coerce.number(), current_page: z.coerce.number() }).passthrough() });
export type Client = z.infer<typeof ClientRowSchema>;
export type Session = Awaited<ReturnType<typeof authenticate>>;

export async function authenticate(browser: Browser, tenant: TenantName) {
  const session = await authenticateStaff(browser, tenant);
  return {
    ...session,
    list: async (params = "") => ListSchema.parse(await session.get(`clients${params ? `?${params}` : ""}`)),
    detail: async (id: string) => ClientRowSchema.parse(await session.get(`clients/${id}`)),
  };
}

export function clientId(client: Client): string {
  const id = client.id ?? client.uuid;
  if (!id) throw new Error("Client fixture has no UUID.");
  return id;
}
export function requirePermissions(session: Session, ...permissions: string[]) {
  for (const permission of permissions) {
    if (!session.profile.permissions.includes(permission)) throw new Error(`Selected ${session.tenant} persona lacks required ${permission}; configure a valid fixture, do not bypass the gate.`);
  }
}
export async function openClientCreate(page: Page) {
  await page.goto("/clients/create");
  // Client create has asynchronous dropdown/default hydration and no ready marker.
  // Wait only at this bootstrap boundary; list/detail pages poll and must not use it.
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#name")).toBeVisible();
}

export async function searchClients(page: Page, value: string) {
  const input = page.getByPlaceholder("Search by name, phone, or PPPoE ID");
  if (!(await input.isVisible())) {
    // Desktop filter trigger currently has no accessible name. Scope by its specific
    // rendered icon until the shared FormFilter supplies an aria-label.
    await page.getByRole("button").filter({ has: page.locator("svg.lucide-funnel") }).click();
  }
  await expect(input).toBeVisible();
  await input.fill(value);
}
export const test = base.extend<{ ownedClient: Client }, { staff: Session }>({
  staff: [async ({ browser }, use) => {
    const tenant = process.env.E2E_TENANT === "mk" ? "mk" : "cp";
    const session = await authenticate(browser, tenant);
    try { await use(session); } finally { await session.dispose(); }
  }, { scope: "worker" }],
  page: authenticatedStaffPage,
  ownedClient: async ({ staff }, use) => {
    const fixture = isolatedFixtures(staff.tenant);
    requirePermissions(staff, "clients.create", "clients.delete", "archived-clients.delete");
    const payload = { ...fixture.clientPayload, name: `E2E Client ${randomUUID()}`, pppoe_username: `e2e-${randomUUID()}`, pppoe_password: randomUUID(), phone: "01700000001", network_id: fixture.network.id, package_id: fixture.package.id, welcome_notification: 0, login_sms_notification: 0, cable_invoice: 0 };
    const response = await staff.call("clients", "POST", payload);
    if (response.status >= 400) throw new Error(`Isolated fixture creation failed (${response.status}); verify fake adapters and payload.`);
    z.object({ success: z.literal(true) }).parse(response.body);
    const matches = (await staff.list(`any=${encodeURIComponent(payload.pppoe_username)}`)).data.filter(row => row.pppoe_username === payload.pppoe_username);
    if (matches.length !== 1) throw new Error("Created fixture could not be uniquely resolved by its test-owned PPPoE identity.");
    const id = clientId(matches[0]);
    try { await use(await staff.detail(id)); }
    finally {
      const deleted = await staff.call(`clients/${id}`, "DELETE");
      if (![200, 404].includes(deleted.status)) throw new Error(`Client cleanup failed (${deleted.status}); preserve fixture ${id} for investigation.`);
      const purged = await staff.call(`archived-clients/${id}`, "DELETE");
      if (![200, 404].includes(purged.status)) throw new Error(`Archived fixture cleanup failed (${purged.status}).`);
    }
  },
});
export { expect };
