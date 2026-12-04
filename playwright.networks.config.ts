import { defineConfig, devices } from "@playwright/test";
import { tenantCredentials } from "@/tests/e2e/clients/environment";

const tenant = process.env.E2E_TENANT ?? "cp";
if (tenant !== "cp" && tenant !== "mk") {
  throw new Error("Network company tests require E2E_TENANT=cp or mk.");
}
const artifactRoot = process.env.E2E_NETWORK_ARTIFACT_DIR ?? "playwright-report/networks";

export default defineConfig({
  testDir: "./tests/e2e/networks",
  outputDir: `${artifactRoot}/artifacts`,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [
    ["list"],
    ["html", { outputFolder: `${artifactRoot}/html`, open: "never" }],
    ["json", { outputFile: `${artifactRoot}/results.json` }],
  ],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: tenantCredentials(tenant).baseURL,
    locale: "en-US",
    timezoneId: "Asia/Dhaka",
    serviceWorkers: "block",
    // Per-test UI sign-in includes credentials; never record its network payload.
    trace: "off",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [{ name: "networks-chromium" }],
});
