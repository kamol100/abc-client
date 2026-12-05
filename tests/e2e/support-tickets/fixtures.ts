import { test as base, expect, type Browser, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { type TenantName } from "@/tests/e2e/clients/environment";

import { authenticateStaff, authenticatedStaffPage } from "@/tests/e2e/helpers/staff-session";

const NamedSchema = z.object({ id: z.coerce.number().int().positive(), name: z.string() }).passthrough();
const TicketSchema = z.object({
  id: z.string().uuid(),
  ticket_code: z.string().min(1),
  message: z.string(),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["open", "in_progress", "resolved", "closed"]),
  client: NamedSchema.extend({
    phone: z.string().nullable().optional(),
  }).nullable().optional(),
  subject: NamedSchema.nullable().optional(),
  staff: NamedSchema.nullable().optional(),
  messages_count: z.coerce.number().optional(),
}).passthrough();
const MessageSchema = z.object({
  id: z.coerce.number(),
  message: z.string(),
  staff: NamedSchema.nullable().optional(),
  client: NamedSchema.nullable().optional(),
  created_at: z.string().nullable().optional(),
}).passthrough();
const ListSchema = z.object({
  data: z.array(TicketSchema),
  pagination: z.object({
    total: z.coerce.number(),
    total_pages: z.coerce.number(),
    current_page: z.coerce.number(),
  }).passthrough(),
});

export type Ticket = z.infer<typeof TicketSchema>;
export type NamedChoice = z.infer<typeof NamedSchema>;
export type Session = Awaited<ReturnType<typeof authenticate>>;

const STATUS_LABEL: Record<Ticket["status"], string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

export function namedList(data: unknown): NamedChoice[] {
  const wrapped = z.object({ data: z.array(NamedSchema) }).safeParse(data);
  if (wrapped.success) return wrapped.data.data;
  return z.array(NamedSchema).parse(data);
}

export function uniqueNamed(rows: NamedChoice[], kind: string): NamedChoice {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.name, (counts.get(row.name) ?? 0) + 1);
  const choice = rows.find((row) => row.name.trim().length > 0 && counts.get(row.name) === 1);
  if (!choice) throw new Error(`No uniquely named ${kind} is available for a ticket fixture.`);
  return choice;
}

export async function authenticate(browser: Browser, tenant: TenantName) {
  const session = await authenticateStaff(browser, tenant);
  return {
    ...session,
    tickets: async (params = "") => ListSchema.parse(await session.get(`tickets${params ? `?${params}` : ""}`)),
    ticket: async (id: string) => TicketSchema.parse(await session.get(`tickets/${id}`)),
    messages: async (id: string) => {
      const data = await session.get(`tickets/${id}/messages`);
      const wrapped = z.object({ data: z.array(MessageSchema) }).safeParse(data);
      return wrapped.success ? wrapped.data.data : z.array(MessageSchema).parse(data);
    },
  };
}

export function requirePermissions(session: Session, ...permissions: string[]) {
  for (const permission of permissions) {
    if (!session.profile.permissions.includes(permission)) {
      throw new Error(`Selected ${session.tenant} persona lacks ${permission}.`);
    }
  }
}

export async function chooseDropdown(page: Page, fieldName: string, label: string, searchable = true) {
  const input = page.locator(`[id="${fieldName}"]`);
  await input.click();
  if (searchable) await input.fill(label);
  const option = page.getByRole("option", { name: label, exact: true });
  await expect(option).toBeVisible();
  await option.click();
}

export async function openTicketFilters(page: Page) {
  const input = page.locator("#ticket_id");
  if (!(await input.isVisible())) {
    await page.getByRole("button", { name: "Filter", exact: true }).click();
  }
  await expect(input).toBeVisible();
}

export async function deleteTicket(session: Session, id: string) {
  const deleted = await session.call(`tickets/${id}`, "DELETE");
  if (![200, 404].includes(deleted.status)) {
    throw new Error(`Ticket cleanup failed (${deleted.status}).`);
  }
}

export async function withOwnedTicket(session: Session, run: (ticket: Ticket) => Promise<void>) {
  requirePermissions(session, "tickets.create", "tickets.delete", "tickets.show");
  const client = uniqueNamed(namedList(await session.get("dropdown-clients")), "client");
  const subject = uniqueNamed(namedList(await session.get("dropdown-subjects")), "subject");
  const message = `E2E ticket ${randomUUID()}`;
  const created = await session.call("tickets", "POST", {
    client_id: client.id,
    subject_id: subject.id,
    message,
    priority: "medium",
    status: "open",
  });
  if (created.status !== 200) throw new Error(`Ticket fixture create failed (${created.status}).`);
  let ticket: Ticket | undefined;
  try {
    await expect.poll(async () => {
      const matches = (await session.tickets()).data.filter((row) => row.message === message);
      ticket = matches.length === 1 ? matches[0] : undefined;
      return matches.length;
    }).toBe(1);
    if (!ticket) throw new Error("Owned ticket was not resolved.");
    await run(ticket);
  } finally {
    if (ticket) await deleteTicket(session, ticket.id);
  }
}

export function ticketRow(page: Page, ticketCode: string) {
  return page.getByRole("row").filter({ has: page.getByText(ticketCode, { exact: true }) });
}

export async function expectTicketDetails(page: Page, ticket: Ticket) {
  await expect(page).toHaveURL(new RegExp(`/tickets/view/${ticket.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: ticket.subject?.name ?? "Ticket", exact: true })).toBeVisible();
  await expect(page.getByText(ticket.ticket_code, { exact: true })).toBeVisible();
  const conversation = page.getByRole("region", { name: "Conversation", exact: true });
  await expect(conversation.getByText(ticket.message, { exact: true })).toBeVisible();
  const info = page.getByRole("region", { name: "Information", exact: true });
  await expect(info.getByText(STATUS_LABEL[ticket.status], { exact: true })).toBeVisible();
  await expect(info.getByText(ticket.staff?.name ?? "Not Assigned", { exact: true })).toBeVisible();
  await expect(info.getByText(ticket.subject?.name ?? "—", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Client", exact: true }).getByText(ticket.client?.name ?? "—", { exact: true })).toBeVisible();
}

export async function expectTicketRow(page: Page, ticket: Ticket) {
  const row = ticketRow(page, ticket.ticket_code);
  await expect(row).toBeVisible();
  await expect(row.getByText(ticket.client?.name ?? "—", { exact: true }).first()).toBeVisible();
  await expect(row.getByText(ticket.subject?.name ?? "—", { exact: true }).first()).toBeVisible();
  await expect(row.getByText(ticket.priority, { exact: true })).toBeVisible();
  await expect(row.getByText(STATUS_LABEL[ticket.status], { exact: true })).toBeVisible();
  await expect(row.getByText(ticket.staff?.name ?? "Not Assigned", { exact: true }).first()).toBeVisible();
  await expect(row.getByText(String(ticket.messages_count ?? 0), { exact: true }).first()).toBeVisible();
}

export const test = base.extend<{}, { staff: Session }>({
  staff: [async ({ browser }, use) => {
    const session = await authenticate(browser, "cp");
    try {
      await use(session);
    } finally {
      await session.dispose();
    }
  }, { scope: "worker" }],
  page: authenticatedStaffPage,
});

export { expect };
