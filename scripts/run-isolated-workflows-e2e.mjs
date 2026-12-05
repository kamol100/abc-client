import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { once } from "node:events";

const workflow = process.argv[2];
if (!["clients", "platform-support", "resellers"].includes(workflow)) throw new Error("Choose clients, platform-support or resellers.");
const args = process.argv.slice(3);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backend = resolve(process.env.ISP_BACKEND_DIR ?? join(root, "../isp-backend"));
const scratch = await mkdtemp(join(tmpdir(), "isp-workflows-e2e-"));
const artifacts = process.env.WF_E2E_ARTIFACT_DIR
  ? resolve(process.env.WF_E2E_ARTIFACT_DIR)
  : await mkdtemp(join(tmpdir(), "isp-workflows-e2e-report-"));
const password = randomBytes(24).toString("hex");
const children = new Set();
let broker;

function launch(command, args, options) {
  const child = spawn(command, args, options);
  children.add(child);
  child.once("exit", () => children.delete(child));
  return child;
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    for (const child of children) child.kill("SIGTERM");
  });
}

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

async function startApi() {
  const storage = join(scratch, "backend-storage");
  await mkdir(join(storage, "framework/views"), { recursive: true });
  const php = launch(join(backend, "scripts/ai/backend-test"), [join(root, "tests/e2e/disposable/WorkflowsFixture.php")], {
    cwd: backend,
    env: { ...process.env, WF_E2E_WORKFLOW: workflow, WF_E2E_BACKEND: backend, WF_E2E_PASSWORD: password, WF_E2E_DISPOSABLE: "1", WF_E2E_STORAGE: storage },
    stdio: ["pipe", "pipe", "inherit"],
  });
  const lines = createInterface({ input: php.stdout });
  const pending = new Map();
  let sequence = 0;
  const accounts = await new Promise((ready, reject) => {
    function accept(line) {
      if (!line.startsWith("{")) return;
      const parsed = JSON.parse(line);
      if (parsed.fixture) {
        ready(parsed.fixture);
      } else {
        pending.get(parsed.id)?.(parsed);
        pending.delete(parsed.id);
      }
    }
    lines.on("line", accept);
    php.once("error", reject);
    php.once("exit", (code) => {
      reject(new Error(`The isolated Laravel fixture exited (${code}).`));
      for (const respond of pending.values()) respond({ status: 503, body: "", headers: {} });
      pending.clear();
    });
  });

  broker = createServer(async (request, response) => {
    if (!request.url?.startsWith("/api/")) {
      response.writeHead(404).end();
      return;
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const headers = Object.fromEntries(
      Object.entries(request.headers).filter(([key, value]) => typeof value === "string" && key !== "content-length"),
    );
    const id = ++sequence;
    pending.set(id, (result) => {
      response.writeHead(result.status, result.headers).end(Buffer.from(result.body, "base64"));
    });
    let form;
    const files = [];
    if (String(request.headers["content-type"] ?? "").startsWith("multipart/form-data")) {
      const data = await new Request("http://fixture/upload", { method: "POST", headers: request.headers, body: Buffer.concat(chunks) }).formData();
      form = {};
      for (const [name, value] of data) {
        if (typeof value === "string") form[name] = value;
        else files.push({ field: name, name: value.name, type: value.type, bytes: Buffer.from(await value.arrayBuffer()).toString("base64") });
      }
    }
    php.stdin.write(JSON.stringify({
      form, files, id, method: request.method, url: request.url, headers, body: Buffer.concat(chunks).toString("base64"),
    }) + "\n");
  });

  const port = await listen(broker);
  return { accounts, api: `http://127.0.0.1:${port}` };
}

async function startFrontend(api) {
  // A scratch checkout gives Next its own build cache and leaves the developer's app and environment alone.
  for (const name of ["app", "auth", "components", "content", "context", "data", "hooks", "lib", "types", "public",
    "package.json", "next.config.ts", "next-env.d.ts", "postcss.config.mjs", "tailwind.config.ts", "tsconfig.json", "proxy.ts", "i18n.ts"]) {
    await cp(join(root, name), join(scratch, name), { recursive: true });
  }
  await symlink(join(root, "node_modules"), join(scratch, "node_modules"), "dir");
  const fonts = join(scratch, "offline-fonts.cjs");
  await writeFile(fonts, 'module.exports = new Proxy({}, { get: () => "@font-face { font-family: Fixture; src: local(Arial); }" });');
  const probe = createServer();
  const port = await listen(probe);
  await new Promise((done) => probe.close(done));

  const next = launch(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: scratch,
    env: {
      ...process.env,
      AUTH_URL: `http://app.isp.test:${port}`,
      NEXTAUTH_URL: "",
      AUTH_SECRET: randomBytes(32).toString("hex"),
      NEXTAPI_URL: api,
      NEXT_PUBLIC_API: api,
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_FONT_GOOGLE_MOCKED_RESPONSES: fonts,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((ready, reject) => {
    createInterface({ input: next.stdout }).on("line", (line) => {
      process.stdout.write(line.replaceAll(password, "[redacted]") + "\n");
      if (line.includes("Ready in")) ready();
    });
    next.once("error", reject);
    next.once("exit", (code) => reject(new Error(`The isolated Next.js app exited (${code}).`)));
  });
  return port;
}

try {
  const { accounts: fixture, api } = await startApi();
  const port = await startFrontend(api);
  await writeFile(join(scratch, "client-fixture.json"), JSON.stringify({ ...fixture.client,
    baseURL: `http://cp.isp.test:${port}`, backendURL: api }));
  await writeFile(join(scratch, "support-fixture.json"), JSON.stringify({ ...fixture.support,
    baseURL: `http://cp.isp.test:${port}`, backendURL: api }));
  if (workflow === "resellers") await writeFile(join(scratch, "reseller-fixture.json"), JSON.stringify({ ...fixture.reseller,
    baseURL: `http://cp.isp.test:${port}`, backendURL: api }));
  const playwright = launch(process.execPath, [join(root, "node_modules/@playwright/test/cli.js"), "test",
    `--config=playwright.${workflow}.config.ts`, ...(["clients", "resellers"].includes(workflow) ? [`--project=${workflow}-isolated`] : []), ...args], {
    cwd: root,
    env: { ...process.env, TZ: "Asia/Dhaka", NEXTAPI_URL: api,
      E2E_TENANT: "cp", E2E_CP_BASE_URL: `http://cp.isp.test:${port}`, E2E_CP_USERNAME: "wf_cp", E2E_CP_PASSWORD: password,
      E2E_MK_BASE_URL: `http://mk.isp.test:${port}`, E2E_MK_USERNAME: "wf_mk", E2E_MK_PASSWORD: password,
      E2E_RESELLER_DISPOSABLE: "1", E2E_RESELLER_FIXTURE_FILE: join(scratch, "reseller-fixture.json"),
      E2E_RESELLER_ARTIFACT_DIR: join(artifacts, "resellers"),
      E2E_CLIENT_MUTATIONS: "1", E2E_CLIENT_FIXTURE_FILE: join(scratch, "client-fixture.json"),
      E2E_PLATFORM_SUPPORT_DISPOSABLE: "1", E2E_PLATFORM_SUPPORT_FIXTURE_FILE: join(scratch, "support-fixture.json"),
      E2E_CLIENT_ARTIFACT_DIR: join(artifacts, "clients"), E2E_PLATFORM_SUPPORT_ARTIFACT_DIR: join(artifacts, "platform-support"),
    },
    stdio: "inherit",
  });
  const [code] = await once(playwright, "exit");
  console.log(`Disposable workflow acceptance artifacts: ${artifacts}`);
  process.exitCode = code ?? 1;
} finally {
  broker?.close();
  broker?.closeAllConnections();
  const exits = [...children].map((child) => {
    const ended = once(child, "exit").catch(() => {});
    child.kill("SIGTERM");
    return ended;
  });
  await Promise.all(exits);
  await rm(scratch, { force: true, recursive: true });
}
