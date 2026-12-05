import { readFileSync } from "node:fs";
import { z } from "zod";
import { backendURL, tenantCredentials } from "@/tests/e2e/clients/environment";

const FixtureSchema = z.object({
  isolatedDatabase: z.literal(true),
  fakeRouterAndNotifications: z.literal(true),
  containsCustomerData: z.literal(false),
  tenant: z.literal("cp"),
  baseURL: z.string().url(),
  backendURL: z.string().url(),
  actor: z.object({ id: z.string().uuid(), username: z.string().min(1) }),
  target: z.object({ id: z.string().uuid(), name: z.string().min(1), userId: z.string().uuid() }),
  decoyId: z.string().uuid(),
});

export function resellerRoleFixture() {
  const file = process.env.E2E_RESELLER_FIXTURE_FILE;
  if (process.env.E2E_RESELLER_DISPOSABLE !== "1" || !file) {
    throw new Error("Reseller role denial requires a disposable fixture. Run npm run test:e2e:resellers:isolated; never change a live user's roles.");
  }
  const fixture = FixtureSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  if (new URL(fixture.baseURL).origin !== new URL(tenantCredentials("cp").baseURL).origin
    || new URL(fixture.backendURL).origin !== new URL(backendURL()).origin) {
    throw new Error("Disposable reseller fixture origin/API does not match this test target.");
  }
  return fixture;
}
