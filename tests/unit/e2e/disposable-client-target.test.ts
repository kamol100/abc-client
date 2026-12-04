import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { isolatedFixtures } from "@/tests/e2e/clients/environment";

let directory: string;
const fixture = {
  isolatedDatabase: true, fakeRouterAndNotifications: true, tenant: "cp",
  baseURL: "http://cp.isp.test:54321", backendURL: "http://127.0.0.1:54322",
  network: { id: 1, name: "Fixture router" }, package: { id: 1, name: "Fixture package" }, clientPayload: {},
};
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "workflow-guard-"));
  vi.stubEnv("E2E_CLIENT_MUTATIONS", "1");
  vi.stubEnv("E2E_CLIENT_FIXTURE_FILE", join(directory, "fixture.json"));
  vi.stubEnv("E2E_CP_BASE_URL", fixture.baseURL);
  vi.stubEnv("E2E_CP_USERNAME", "fixture");
  vi.stubEnv("E2E_CP_PASSWORD", "fixture-only");
  vi.stubEnv("NEXTAPI_URL", fixture.backendURL);
  writeFileSync(join(directory, "fixture.json"), JSON.stringify(fixture));
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(directory, { recursive: true, force: true }); });

// রাউটার ও নোটিফিকেশন নকল এবং একই scratch origin/API হলে তবেই পরিবর্তনের ফিক্সচার গ্রহণ করে কি না দেখি।
it("Disposable client target: accept a fixture bound to the current scratch app and API", () => {
  expect(isolatedFixtures("cp").network.name).toBe("Fixture router");
});
for (const [label, key, value] of [
  ["a different app port", "E2E_CP_BASE_URL", "http://cp.isp.test:54323"],
  ["a different API port", "NEXTAPI_URL", "http://127.0.0.1:54324"],
] as const) {
  // পুরোনো ফিক্সচারের ফাইল দিয়ে অন্য অ্যাপ বা API-তে পরিবর্তন চালু হতে দেয় না কি না দেখি।
  it(`Disposable client target: reject ${label} before permitting mutations`, () => {
    vi.stubEnv(key, value);
    expect(() => isolatedFixtures("cp")).toThrow("does not match");
  });
}
// শুধু ফাইল থাকলেই পরিবর্তন অনুমোদিত নয়—স্পষ্ট opt-in-ও লাগে কি না দেখি।
it("Disposable client target: keep mutations blocked when the opt-in is missing", () => {
  vi.stubEnv("E2E_CLIENT_MUTATIONS", "");
  expect(() => isolatedFixtures("cp")).toThrow("no live router/customer mutations");
});
