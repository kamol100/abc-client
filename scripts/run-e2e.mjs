import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const cli = require.resolve("@playwright/test/cli");
const args = process.argv.slice(2);
const fixtureRunners = {
  "playwright.resellers.config.ts": "scripts/run-resellers-e2e.mjs",
  "playwright.mikrotik-sync.config.ts": "scripts/run-mikrotik-sync-e2e.mjs",
  "playwright.referrals.config.ts": "scripts/run-referral-e2e.mjs",
  "playwright.fund-reports.config.ts": "scripts/run-fund-reports-e2e.mjs",
  "playwright.products.config.ts": "scripts/run-products-e2e.mjs",
};

// Each feature keeps its own authentication, fixtures and reports. Discover new
// root-level suite configs automatically so the standard command includes them.
const configs = readdirSync(root)
  .filter((name) => /^playwright(?:\..+)?\.config\.ts$/.test(name))
  .sort();

if (args.some((arg) => arg === "--config" || arg === "-c" || arg.startsWith("--config="))) {
  console.error("Use a focused suite command to select a config; test:e2e runs all suite configs.");
  process.exit(1);
}

let failed = false;
const results = [];
for (const config of configs) {
  console.log(`\nRunning Playwright suite: ${config}`);
  const fixtureRunner = fixtureRunners[config];
  const command = fixtureRunner
    ? [fixtureRunner, ...args]
    : config === "playwright.platform-support.config.ts"
      ? ["scripts/run-isolated-workflows-e2e.mjs", "platform-support", ...args]
    : [cli, "test", `--config=${config}`, ...args];
  // Client reads stay on the configured tenant; mutations get a separate scratch app/database.
  if (config === "playwright.clients.config.ts") command.splice(3, 0, "--project=clients-chromium");
  const result = spawnSync(process.execPath, command, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  if (result.signal === "SIGINT" || result.signal === "SIGTERM") {
    process.exit(result.signal === "SIGINT" ? 130 : 143);
  }
  const succeeded = !result.error && result.status === 0;
  if (result.error) console.error(`Unable to run ${config}: ${result.error.message}`);
  results.push(`${config}: ${succeeded ? "completed" : "failed"}`);
  failed ||= !succeeded;
  if (config === "playwright.clients.config.ts") {
    const isolated = spawnSync(process.execPath, ["scripts/run-isolated-workflows-e2e.mjs", "clients", ...args], {
      cwd: root, env: process.env, stdio: "inherit",
    });
    if (isolated.signal === "SIGINT" || isolated.signal === "SIGTERM") process.exit(isolated.signal === "SIGINT" ? 130 : 143);
    const isolatedSucceeded = !isolated.error && isolated.status === 0;
    results.push(`clients-isolated: ${isolatedSucceeded ? "completed" : "failed"}`);
    failed ||= !isolatedSucceeded;
  }
}

console.log(`\nPlaywright suite results:\n${results.join("\n")}`);
process.exitCode = failed ? 1 : 0;
