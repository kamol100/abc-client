import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resellerRoleFixture } from "@/tests/e2e/resellers/environment";

let directory: string;
const fixture = {
  isolatedDatabase: true, fakeRouterAndNotifications: true, containsCustomerData: false, tenant: "cp",
  baseURL: "http://cp.isp.test:54321", backendURL: "http://127.0.0.1:54322",
  actor: { id: "00000000-0000-4000-8000-000000000001", username: "fixture-admin" },
  target: { id: "00000000-0000-4000-8000-000000000002", name: "Fixture Admin reseller", userId: "00000000-0000-4000-8000-000000000003" },
  decoyId: "00000000-0000-4000-8000-000000000004",
};
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "reseller-guard-"));
  vi.stubEnv("E2E_RESELLER_DISPOSABLE", "1");
  vi.stubEnv("E2E_RESELLER_FIXTURE_FILE", join(directory, "fixture.json"));
  vi.stubEnv("E2E_CP_BASE_URL", fixture.baseURL);
  vi.stubEnv("E2E_CP_USERNAME", "fixture-admin");
  vi.stubEnv("E2E_CP_PASSWORD", "fixture-only");
  vi.stubEnv("NEXTAPI_URL", fixture.backendURL);
  writeFileSync(join(directory, "fixture.json"), JSON.stringify(fixture));
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(directory, { recursive: true, force: true }); });

// ফিক্সচারের অ্যাপ ও API একই scratch লক্ষ্য হলে সুনির্দিষ্ট Admin রিসেলার গ্রহণ করে কি না দেখি।
it("Disposable reseller target: accept a fixture bound to the current app and API", () => {
  expect(resellerRoleFixture().target.userId).toBe(fixture.target.userId);
});
for (const [label, key, value] of [
  ["another app port", "E2E_CP_BASE_URL", "http://cp.isp.test:54323"],
  ["another API port", "NEXTAPI_URL", "http://127.0.0.1:54324"],
] as const) {
  // পুরোনো ফিক্সচার দিয়ে অন্য অ্যাপ বা API-তে impersonation চেষ্টা বন্ধ থাকে কি না দেখি।
  it(`Disposable reseller target: reject ${label}`, () => {
    vi.stubEnv(key, value);
    expect(() => resellerRoleFixture()).toThrow("does not match");
  });
}
// ফাইল থাকলেও আলাদা opt-in ছাড়া লাইভ ব্যবহারকারীর ভূমিকা দিয়ে পরীক্ষা চলে না কি না দেখি।
it("Disposable reseller target: reject a missing explicit opt-in", () => {
  vi.stubEnv("E2E_RESELLER_DISPOSABLE", "");
  expect(() => resellerRoleFixture()).toThrow("never change a live user's roles");
});

// গ্রাহকের তথ্য আছে এমন ফিক্সচারকে নিরাপদ role ফিক্সচার বলে গ্রহণ করে না কি না দেখি।
it("Disposable reseller target: reject a fixture containing customer data", () => {
  writeFileSync(join(directory, "fixture.json"), JSON.stringify({ ...fixture, containsCustomerData: true }));
  expect(() => resellerRoleFixture()).toThrow();
});
