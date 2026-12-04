import type { Page } from "@playwright/test";
import { test, expect, type Session } from "@/tests/e2e/clients/fixtures";

async function expectSignedIn(page: Page, staff: Session) {
  await expect(page).toHaveURL(`${staff.baseURL}/dashboard`);
  const menu = page.getByRole("button", { name: /user menu/i });
  await expect(menu).toBeVisible();
  await menu.click({ trial: true });
  const response = await page.request.get("/api/proxy/v1/user-settings");
  expect(response.status()).toBe(200);
  const { data } = await response.json();
  expect(data.profile.username).toBe(staff.profile.profile.username);
  expect(data.profile.company.domain).toBe(new URL(staff.baseURL).hostname);
}

async function expectSignedOut(page: Page) {
  await expect(page).toHaveURL(/\/admin(?:\?.*)?$/);
  await expect(page.locator("#username")).toBeVisible();
  await expect(page.getByRole("button", { name: /user menu/i })).toHaveCount(0);
  expect((await page.request.get("/api/proxy/v1/user-settings", { maxRedirects: 0 })).status()).toBe(401);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: /user menu/i }).click();
  await expect(page.getByText("Sign out", { exact: true })).toBeVisible();
  await page.getByText("Sign out", { exact: true }).click();
  await expectSignedOut(page);
}

// প্রকৃত লগইনের ট্যাব খোলা থাকলে রিলোড এবং একই ব্রাউজারের নতুন ট্যাবেও সেশন থাকে কি না দেখি।
test("FT006-02 Staff session with an open tab: stay signed in after reload and opening another tab", async ({ page, context, staff }) => {
  await test.step("Reload the real sign-in tab without restoring saved cookies", async () => {
    await page.reload();
    await expectSignedIn(page, staff);
  });
  await test.step("Open another tab while the authenticated tab remains open", async () => {
    const second = await context.newPage();
    try {
      await second.goto("/dashboard");
      // Observe the application's own presence check; never inject a marker into the tab.
      await expect.poll(() => second.evaluate(() => sessionStorage.getItem("isp.staff-tab"))).toBe("1");
      await expectSignedIn(second, staff);
    } finally { await second.close(); }
    await page.reload();
    await expectSignedIn(page, staff);
  });
});

// অতিরিক্ত মোবাইল কনটেক্সটে আসল লগইন হয় এবং তার লগআউট মূল পরীক্ষার সেশন বন্ধ করে না কি না দেখি।
test("FT006-02 Separate staff browser contexts: keep the original session after another context signs out", async ({ page, staff }) => {
  const extra = await staff.newContext({ viewport: { width: 390, height: 800 } });
  try {
    const second = extra.pages()[0];
    await expectSignedIn(second, staff);
    expect(second.viewportSize()).toEqual({ width: 390, height: 800 });
    await signOut(second);
    await page.reload();
    await expectSignedIn(page, staff);
  } finally { await extra.close(); }
});

// লগআউটের পর প্রোটেক্টেড পেজ খুললেও ফিক্সচার নিজে থেকে আবার লগইন করায় না কি না যাচাই করি।
test("FT006-02 Explicit staff logout: stay signed out when reopening and reloading the dashboard", async ({ page }) => {
  await signOut(page);
  await page.goto("/dashboard");
  await expectSignedOut(page);
  await page.reload();
  await expectSignedOut(page);
});

// সব ট্যাব বন্ধের পর শুধু পুরোনো কুকি ফিরিয়ে দিলে ব্রাউজার-বন্ধ লগআউট সেশন বাতিল করে কি না দেখি।
test("FT006-02 Browser-close logout enabled: reject saved cookies after every authenticated tab closes", async ({ browser, staff }) => {
  const enabled = staff.profile.settings.logout_on_browser_close;
  expect([true, 1, "1", "true"], "This regression requires browser-close logout already enabled; do not change the tenant setting.").toContain(enabled);
  const original = await staff.newContext();
  let saved: Awaited<ReturnType<typeof original.storageState>>;
  try {
    await expectSignedIn(original.pages()[0], staff);
    saved = await original.storageState();
  } finally { await original.close(); }

  // Deliberate negative test only: replay in-memory cookies after closing every tab.
  const reopened = await browser.newContext({ baseURL: staff.baseURL, storageState: saved, serviceWorkers: "block" });
  try {
    const page = await reopened.newPage();
    await page.goto("/dashboard");
    await expectSignedOut(page);
    await page.reload();
    await expectSignedOut(page);
  } finally { await reopened.close(); }
});
