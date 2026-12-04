import { defineConfig, devices } from "@playwright/test";
import { tenantCredentials } from "@/tests/e2e/clients/environment";
import { legacyCredentials } from "@/tests/e2e/helpers/auth";

const tenant = process.env.E2E_TENANT ?? "cp";
if (tenant !== "cp" && tenant !== "mk" && tenant !== "vp") throw new Error("E2E_TENANT must be cp, mk or vp for legacy tests.");
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? tenantCredentials(tenant).baseURL;
legacyCredentials(baseURL);
const artifactRoot = process.env.E2E_LEGACY_ARTIFACT_DIR ?? "playwright-report/legacy-suite";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: `${artifactRoot}/artifacts`,
  fullyParallel: true,
  timeout: 60_000,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: { baseURL, trace: "off", locale: "en-US", timezoneId: "Asia/Dhaka", serviceWorkers: "block" },
  projects: [{
    name: "chromium",
    // Root specs belong to this suite; feature directories have their own configs.
    testMatch: /tests[\\/]e2e[\\/][^\\/]+\.spec\.ts$/,
    use: { ...devices["Desktop Chrome"] },
  }],
});
