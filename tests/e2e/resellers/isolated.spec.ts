import { z } from "zod";
import { resellerRoleFixture } from "@/tests/e2e/resellers/environment";
import { expect, openRowMenu, requirePermissions, resellerRow, resellers, test } from "@/tests/e2e/resellers/fixtures";

const UserSchema = z.object({ id: z.string().uuid(), roles: z.array(z.object({ name: z.string() })) });
const IdentitySchema = z.object({
  profile: z.object({ id: z.string().uuid(), username: z.string(), company: z.object({ domain: z.string() }) }),
  settings: z.object({ roles: z.array(z.string()) }),
});

// নিজস্ব SQLite-এ দুইজন Admin নিশ্চিত করে সঠিক রিসেলারে সুইচ নিষিদ্ধ থাকে ও আগের পরিচয় রিলোডেও থাকে কি না দেখি।
test("RS-A06 Switch to an admin-role reseller: deny the switch and keep the staff session", async ({ page, staff }) => {
  const fixture = resellerRoleFixture();
  requirePermissions(staff, "impersonate.start", "resellers.access", "users.show");
  const beforeIdentity = IdentitySchema.parse(await staff.get("user-settings"));
  expect(beforeIdentity.profile.id).toBe(fixture.actor.id);
  expect(beforeIdentity.profile.username).toBe(fixture.actor.username);
  expect(beforeIdentity.settings.roles).toEqual(["Admin"]);
  const targetUser = UserSchema.parse(await staff.get(`users/${fixture.target.userId}`));
  expect(targetUser.id).toBe(fixture.target.userId);
  expect(targetUser.roles.map(role => role.name)).toEqual(["Admin"]);
  const before = await resellers(staff);
  const reseller = before.data.find(row => row.id === fixture.target.id);
  if (!reseller) throw new Error("The named Admin reseller is missing from the disposable fixture.");
  expect(reseller.user?.uuid).toBe(fixture.target.userId);
  expect(before.data.some(row => row.id === fixture.decoyId)).toBe(true);

  await page.goto("/resellers");
  await openRowMenu(page, reseller);
  await page.getByRole("menuitem", { name: "Switch to reseller", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Cannot impersonate an Admin or Super Admin." })).toBeVisible();
  await expect(page.getByText("Impersonating", { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(`${staff.baseURL}/resellers`);
  expect((await resellers(staff)).data.map(row => row.id)).toEqual(before.data.map(row => row.id));

  // The browser's proxy, rather than the separate REST token, proves which identity survived the denial.
  const browserIdentity = async () => {
    const response = await page.request.get("/api/proxy/v1/user-settings");
    expect(response.status()).toBe(200);
    const body: unknown = await response.json();
    return IdentitySchema.parse(z.object({ data: z.unknown() }).parse(body).data);
  };
  expect(await browserIdentity()).toEqual(beforeIdentity);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(resellerRow(page, reseller)).toBeVisible();
  expect(await browserIdentity()).toEqual(beforeIdentity);
  await expect(page.getByText("Impersonating", { exact: true })).toHaveCount(0);
});
