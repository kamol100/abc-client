import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
const args = process.argv.slice(2);
let failed = false;
for (const command of [
  [cli, "test", "--config=playwright.resellers.config.ts", "--project=resellers-chromium", ...args],
  ["scripts/run-isolated-workflows-e2e.mjs", "resellers", ...args],
]) {
  const result = spawnSync(process.execPath, command, { cwd: root, env: process.env, stdio: "inherit" });
  if (result.signal === "SIGINT" || result.signal === "SIGTERM") process.exit(result.signal === "SIGINT" ? 130 : 143);
  if (result.error) console.error(result.error.message);
  failed ||= Boolean(result.error) || result.status !== 0;
}
process.exitCode = failed ? 1 : 0;
