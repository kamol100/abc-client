import { expect, type Browser, type BrowserContextOptions, type Page, type TestFixture, type BrowserContext } from "@playwright/test";
import { z } from "zod";
import { backendURL, tenantCredentials, type TenantName } from "@/tests/e2e/clients/environment";

export type StaffCredentials = { baseURL: string; username: string; password: string };
export type StaffContextOptions = Omit<BrowserContextOptions, "baseURL" | "storageState">;

const IdentitySchema = z.object({
  profile: z.object({ username: z.string(), name: z.string().optional(), company: z.object({ domain: z.string() }) }),
});
const ProfileSchema = IdentitySchema.extend({ permissions: z.array(z.string()), settings: z.record(z.unknown()) });

/** Sign in through the application in this tab. Never manufacture its presence marker or replay cookies. */
export async function loginStaff(page: Page, credentials: StaffCredentials): Promise<void> {
  const origin = new URL(credentials.baseURL).origin;
  if (!["cp.isp.test", "mk.isp.test", "vp.isp.test", "app.isp.test"].includes(new URL(origin).hostname)) {
    throw new Error("Staff browser login requires a registered local tenant host.");
  }
  await page.goto(`${origin}/admin`, { timeout: 30_000 });
  const submit = page.getByRole("button", { name: /^login$/i });
  // The real form disables Login until it mounts. Typing before hydration can lose the input.
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  const csrf = await page.request.get(`${origin}/api/auth/csrf`);
  if (csrf.status() !== 200 || !z.object({ csrfToken: z.string().min(1) }).safeParse(await csrf.json()).success) {
    throw new Error("Staff login could not initialize same-origin CSRF protection.");
  }
  await page.locator("#username").fill(credentials.username);
  await page.locator("#password").fill(credentials.password);
  await submit.click();
  await expect(page).toHaveURL(`${origin}/dashboard`, { timeout: 30_000 });
  const userMenu = page.getByRole("button", { name: /user menu/i });
  await expect(userMenu).toBeVisible();
  // Actionability also waits for any browser-presence checking overlay to clear.
  await userMenu.click({ trial: true });
  const response = await page.request.get(`${origin}/api/proxy/v1/user-settings`);
  if (response.status() !== 200) throw new Error(`Staff UI session verification failed (${response.status()}).`);
  const identity = z.object({ success: z.literal(true), data: IdentitySchema }).parse(await response.json()).data.profile;
  expect(identity.username).toBe(credentials.username);
  expect(identity.company.domain).toBe(new URL(origin).hostname);
  // Only at login bootstrap: wait for dashboard hydration before callers use its menus.
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(`${origin}/dashboard`);
}

/** An extra context owns a real sign-in tab; callers use context.pages()[0] as their test page. */
export async function newStaffContext(browser: Browser, credentials: StaffCredentials, options: StaffContextOptions = {}) {
  const context = await browser.newContext({
    locale: "en-US", timezoneId: "Asia/Dhaka", serviceWorkers: "block", ...options,
    baseURL: credentials.baseURL, storageState: { cookies: [], origins: [] },
  });
  try {
    await loginStaff(await context.newPage(), credentials);
    return context;
  } catch (error) {
    await context.close();
    throw error;
  }
}

/** Separate REST verification token, held only in Node; UI pages authenticate independently. */
export async function authenticateStaff(browser: Browser, tenant: TenantName) {
  const credentials = tenantCredentials(tenant);
  const context = await browser.newContext({ baseURL: credentials.baseURL, serviceWorkers: "block" });
  let headers: Record<string, string> | undefined;
  let disposed = false;
  const dispose = async () => {
    if (disposed) return;
    disposed = true;
    try {
      if (headers) await context.request.post(`${backendURL()}logout`, { headers });
    } finally { await context.close(); }
  };
  try {
    const response = await context.request.post(`${backendURL()}auth/login`, {
      data: { username: credentials.username, password: credentials.password, host: new URL(credentials.baseURL).hostname },
    });
    if (!response.ok()) throw new Error(`Backend ${tenant} authentication failed (${response.status()}).`);
    const { token } = z.object({ success: z.literal(true), token: z.string().min(1) }).parse(await response.json());
    headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };
    const call = async (path: string, method = "GET", data?: unknown) => {
      const response = await context.request.fetch(`${backendURL()}${path.replace(/^\//, "")}`, { method, headers, data });
      const body: unknown = await response.json().catch(() => null);
      return { status: response.status(), body };
    };
    const get = async (path: string) => {
      const response = await call(path);
      if (response.status !== 200) throw new Error(`Backend read ${path.split("?")[0]} failed (${response.status}).`);
      return z.object({ success: z.literal(true), data: z.unknown() }).parse(response.body).data;
    };
    const profile = ProfileSchema.parse(await get("user-settings"));
    expect(profile.profile.username).toBe(credentials.username);
    expect(profile.profile.company.domain).toBe(new URL(credentials.baseURL).hostname);
    return {
      tenant, baseURL: credentials.baseURL, profile, call, get, dispose,
      login: (page: Page) => loginStaff(page, credentials),
      newContext: (options?: StaffContextOptions) => newStaffContext(browser, credentials, options),
    };
  } catch (error) {
    await dispose().catch(() => {});
    throw error;
  }
}

type StaffSession = Awaited<ReturnType<typeof authenticateStaff>>;

/** Preserve Playwright's context options/isolation; sign in once in the actual test page. */
export const authenticatedStaffPage: TestFixture<Page, { context: BrowserContext; staff: StaffSession; baseURL: string | undefined }> = async ({ context, staff, baseURL }, use) => {
  if (!baseURL || new URL(baseURL).origin !== new URL(staff.baseURL).origin) {
    throw new Error("The test context and selected staff tenant must use the same registered origin.");
  }
  const page = await context.newPage();
  await staff.login(page);
  // The built-in context owns teardown, so failure artifacts can still inspect this tab.
  await use(page);
};
