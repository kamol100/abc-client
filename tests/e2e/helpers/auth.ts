import type { Page } from "@playwright/test";
import { tenantCredentials } from "@/tests/e2e/clients/environment";
import { loginStaff, type StaffCredentials } from "@/tests/e2e/helpers/staff-session";

export function legacyCredentials(baseURL: string): StaffCredentials {
  const hostname = new URL(baseURL).hostname;
  const tenant = hostname === "cp.isp.test" ? "cp" : hostname === "mk.isp.test" ? "mk" : hostname === "vp.isp.test" ? "vp" : undefined;
  if (!tenant) throw new Error("Legacy browser tests require a registered CP, MK or VP tenant host.");
  const { E2E_AUTH_USERNAME: username, E2E_AUTH_PASSWORD: password } = process.env;
  if (username || password) {
    if (!username || !password) throw new Error("Supply both E2E_AUTH_USERNAME and E2E_AUTH_PASSWORD.");
    return { baseURL, username, password };
  }
  return { ...tenantCredentials(tenant), baseURL };
}

export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto("/admin");
  await loginStaff(page, legacyCredentials(new URL(page.url()).origin));
}
