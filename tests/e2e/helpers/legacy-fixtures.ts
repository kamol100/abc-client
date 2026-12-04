import { test as base } from "@playwright/test";
import { legacyCredentials } from "@/tests/e2e/helpers/auth";
import { loginStaff } from "@/tests/e2e/helpers/staff-session";

// Public/login smoke tests keep the anonymous base fixture; protected legacy tests sign in here.
export const test = base.extend({
  page: async ({ context, baseURL }, use) => {
    if (!baseURL) throw new Error("A registered tenant baseURL is required for staff tests.");
    const page = await context.newPage();
    await loginStaff(page, legacyCredentials(baseURL));
    await use(page);
  },
});
export { expect } from "@playwright/test";
