import {
  authenticate,
  expect,
  openRowMenu,
  requirePermissions,
  resellerRow,
  resellers,
  test,
} from "@/tests/e2e/resellers/fixtures";

const UNKNOWN = "00000000-0000-4000-8000-000000000001";

for (const path of ["/resellers", "/resellers/create", `/resellers/edit/${UNKNOWN}`, `/resellers/view/${UNKNOWN}`]) {
  // লগইন ছাড়া রিসেলারের প্রতিটি পেজ খুললে একই টেন্যান্টের স্টাফ লগইনে পাঠায় কি না দেখি।
  test(`RS-A01 Reseller page access - ${path.includes('/edit/') ? 'Edit reseller' : path.endsWith('/create') ? 'Create reseller' : path.includes('/view/') ? 'Reseller details' : 'Reseller list'}: redirect signed-out users to staff login`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      locale: "en-US",
      serviceWorkers: "block",
      storageState: { cookies: [], origins: [] },
    });
    try {
      const page = await context.newPage();
      await page.goto(path);
      await expect(page).toHaveURL((url) => (
        url.origin === baseURL
        && url.pathname === "/admin"
        && url.searchParams.get("callbackUrl") === path
      ));
      await expect(page.locator("#username")).toBeVisible();
    } finally {
      await context.close();
    }
  });
}

// অন্য কোম্পানির রিসেলার বিস্তারিত পড়া বা খুঁজে পাওয়া যায় না কি না দেখি।
test("RS-A03 Reseller privacy: prevent another company from reading or searching this company's reseller", async ({ browser, page, staff }) => {
  const other = await authenticate(browser, staff.tenant === "cp" ? "mk" : "cp");
  try {
    const ownList = await resellers(staff);
    const foreignList = await resellers(other);
    const pairs = [
      [staff, foreignList.data[0]],
      [other, ownList.data[0]],
    ] as const;
    expect(ownList.data.length + foreignList.data.length).toBeGreaterThan(0);
    for (const [actor, target] of pairs) {
      if (!target) continue;
      const shown = await actor.call(`resellers/${target.id}`);
      expect([403, 404]).toContain(shown.status);
      expect(JSON.stringify(shown.body ?? {})).not.toContain(target.id);
      const found = await resellers(actor, `name=${encodeURIComponent(target.name)}`);
      expect(found.data.some((row) => row.id === target.id)).toBe(false);
    }
    if (foreignList.data[0]) {
      await page.goto(`/resellers/view/${foreignList.data[0].id}`);
      await expect(page.getByRole("heading", { name: "Profile Information" })).toHaveCount(0);
      await expect(page.getByText(foreignList.data[0].name, { exact: true })).toHaveCount(0);
    }
    if (ownList.data[0]) {
      const context = await other.newContext({ locale: "en-US", serviceWorkers: "block" });
      try {
        const foreignPage = context.pages()[0];
        await foreignPage.goto(`/resellers/view/${ownList.data[0].id}`);
        await expect(foreignPage.getByRole("heading", { name: "Profile Information" })).toHaveCount(0);
        await expect(foreignPage.getByText(ownList.data[0].name, { exact: true })).toHaveCount(0);
      } finally {
        await context.close();
      }
    }
  } finally {
    await other.dispose();
  }
});

// ব্যবহারকারীর সঙ্গে যুক্ত নয় এমন রিসেলারের অ্যাকাউন্ট সুইচের অপশন থাকে না কি না দেখি।
test("RS-A06 Reseller without a linked user: hide the account-switch action", async ({ page, staff }) => {
  requirePermissions(staff, "resellers.access");
  const listed = await resellers(staff);
  const missingUser = listed.data.find((row) => !row.user?.uuid);
  const linked = listed.data.find((row) => row.user?.uuid);
  await page.goto("/resellers");
  if (missingUser) {
    await openRowMenu(page, missingUser);
    await expect(page.getByRole("menuitem", { name: "Switch to reseller" })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  if (!linked) throw new Error("Switch-scope visibility needs one reseller with a linked user on the first page.");
  if (!staff.profile.permissions.includes("impersonate.start")) {
    await openRowMenu(page, linked);
    await expect(page.getByRole("menuitem", { name: "Switch to reseller" })).toHaveCount(0);
    return;
  }
  if (!missingUser) {
    await openRowMenu(page, linked);
    await expect(page.getByRole("menuitem", { name: "Switch to reseller" })).toBeVisible();
  }
});
