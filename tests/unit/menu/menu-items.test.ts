import { describe, expect, it } from "vitest";
import { buildMenuConfig, selectMenuItems, type MenuAccess, type NavMenuItem } from "@/hooks/use-menu-items";

const menu = buildMenuConfig((key) => key);

function access(permissions: string[] | true, extra: Partial<MenuAccess> = {}): MenuAccess {
  const allow = permissions === true ? null : new Set(permissions);
  return {
    hasPermission: (permission) => allow === null || allow.has(permission),
    isReseller: false,
    ...extra,
  };
}

function urls(items: NavMenuItem[]): string[] {
  return items.flatMap((item) => (item.items ? item.items.map((sub) => sub.url) : [item.url]));
}

function group(items: NavMenuItem[], id: number): NavMenuItem {
  const match = items.find((item) => item.id === id);
  if (!match) throw new Error(`missing menu ${id}`);
  return match;
}

describe("admin menu order", () => {
  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «follows the admin sidebar order and keeps every current link»।
  it("Menu items: follows the admin sidebar order and keeps every current link", () => {
    const items = selectMenuItems(menu, access(true));

    expect(items.map((item) => item.url)).toEqual([
      "/dashboard",
      "/clients",
      "#",
      "#",
      "/platform-support-admin",
      "#",
      "#",
      "#",
      "/resellers",
      "#",
      "#",
      "#",
      "#",
      "#",
      "#",
      "#",
      "#",
      "#",
      "/vendors",
      "#",
      "/activity-logs",
      "/histories",
      "/users",
      "#",
      "#",
      "/subscription",
      "/companies",
      "/demo-requests",
      "/archived-clients",
      "#",
      "#",
      "/my-notices",
      "/platform-support",
      "/referrals",
      "/system-health",
      "#",
    ]);
    expect(urls(items)).toEqual([
      "/dashboard",
      "/clients",
      "/tickets",
      "/subjects",
      "/tags",
      "/platform-referrals",
      "/platform-referral-sellers",
      "/platform-support-admin?kind=issue",
      "/platform-support-admin?kind=chat",
      "/platform-support-admin/login-support",
      "/help-management",
      "/help-management/categories",
      "/help-management/statistics",
      "/invoices",
      "/payments",
      "/invoice-types",
      "/expenses",
      "/expense-types",
      "/resellers",
      "/reseller-subscription-billing",
      "/agents",
      "/agent-transactions",
      "/reports/reseller-clients",
      "/networks",
      "/noc",
      "/mikrotik-sync",
      "/mikrotik-commands",
      "/mikrotik-packages",
      "/client-packages",
      "/reseller-packages",
      "/devices",
      "/device-types",
      "/olts",
      "/onus",
      "/client-routers",
      "/hotspot-zones",
      "/hotspot-packages",
      "/hotspot-vouchers",
      "/hotspot-voucher-batches",
      "/hotspot-sessions",
      "/hotspot-sales",
      "/zones",
      "/sub-zones",
      "/client-maps",
      "/tj-box-maps",
      "/tj-boxes",
      "/sms-send",
      "/sms-templates",
      "/telegram",
      "/communication-queue",
      "/communication-logs",
      "/funds",
      "/fund-transactions",
      "/fund-statement",
      "/my-wallets",
      "/client-wallets",
      "/reports/income-expense",
      "/reports/funds",
      "/reports/invoices",
      "/reports/invoice-due-zone",
      "/reports/payments",
      "/reports/expenses",
      "/reports/product-in",
      "/reports/product-out",
      "/reports/new-clients",
      "/reports/btrc",
      "/products",
      "/products/reports",
      "/product-categories",
      "/unit-types",
      "/vendors",
      "/staffs",
      "/salaries",
      "/staff-locations",
      "/activity-logs",
      "/histories",
      "/users",
      "/roles",
      "/permissions",
      "/payment-gateways",
      "/bkash-payments",
      "/subscription",
      "/companies",
      "/demo-requests",
      "/archived-clients",
      "/company-subscriptions",
      "/reseller-subscriptions",
      "/subscription-invoices",
      "/subscription-rollout",
      "/subscription-plans",
      "/subscription-features",
      "/subscription-pricing-page",
      "/platform-notices",
      "/platform-notices/rules",
      "/my-notices",
      "/platform-support?kind=issue",
      "/platform-support?kind=chat",
      "/help",
      "/videos",
      "/referrals",
      "/system-health",
      "/settings/general",
      "/settings/dashboard",
      "/settings/sms",
      "/settings/map",
      "/settings/monitoring",
      "/settings/olt",
      "/settings/notifications",
      "/settings/invoice-print",
      "/settings/menu",
    ]);
    expect(urls(items).some((url) => url.startsWith("/client/"))).toBe(false);
  });
});

describe("admin menu permissions", () => {
  // প্ল্যাটফর্ম নোটিশ বোর্ড আর নিজের নোটিশ মেনু শুধু নিজ নিজ অনুমতিতে দেখা যায় কিনা যাচাই করি।
  it("Menu items: shows the notice board pages only for their own permissions", () => {
    const list = selectMenuItems(menu, access(["platform-notices.access"]));
    const rules = selectMenuItems(menu, access(["platform-notices.rules"]));
    const own = selectMenuItems(menu, access(["notices.access"]));
    expect(group(list, 46).items?.map((item) => item.url)).toEqual(["/platform-notices"]);
    expect(group(rules, 46).items?.map((item) => item.url)).toEqual(["/platform-notices/rules"]);
    expect(urls(own)).toContain("/my-notices");
    expect(urls(own).some((url) => url.startsWith("/platform-notices"))).toBe(false);
    expect(selectMenuItems(menu, access(["notice-feed.index"])).some((item) => item.id === 46 || item.id === 47)).toBe(false);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows only the Help management pages the user can access»।
  it("Menu items: shows only the Help management pages the user can access", () => {
    const articles = selectMenuItems(menu, access(["platform-help-admin.articles.access"]));
    const categories = selectMenuItems(menu, access(["platform-help-admin.categories.access"]));
    expect(group(articles, 40).items?.map((item) => item.url)).toEqual(["/help-management"]);
    expect(group(categories, 40).items?.map((item) => item.url)).toEqual(["/help-management/categories"]);
    const statistics = selectMenuItems(menu, access(["platform-help-admin.video-stats.access"]));
    expect(group(statistics, 40).items?.map((item) => item.url)).toEqual(["/help-management/statistics"]);
    expect(selectMenuItems(menu, access(["platform-support.access"])).some((item) => item.id === 40)).toBe(false);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows a network child only for its own permission»।
  it("Menu items: shows a network child only for its own permission", () => {
    const items = selectMenuItems(menu, access(["networks.access", "mikrotik-packages.access"]));

    expect(urls(items)).toEqual(["/my-bills", "/networks", "/subscription"]);
  });

  // ক্লায়েন্ট রাউটারের সেটআপ পেজ নেটওয়ার্ক মেনুতে শুধু নিজের অনুমতি থাকলেই দেখা যায় কি না যাচাই করি।
  it("Menu items: shows Client routers in the network menu only with its own permission", () => {
    expect(urls(selectMenuItems(menu, access(["client-routers.setup"])))).toEqual(["/my-bills", "/client-routers", "/subscription"]);
    expect(urls(selectMenuItems(menu, access(["onus.access"])))).not.toContain("/client-routers");
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps mikrotik package behind the old packages gate»।
  it("Menu items: keeps mikrotik package behind the old packages gate", () => {
    const hidden = selectMenuItems(menu, access(["mikrotik-packages.access"]));
    const visible = selectMenuItems(menu, access(["packages.access", "mikrotik-packages.access"]));

    expect(urls(hidden)).toEqual(["/my-bills", "/subscription"]);
    expect(urls(visible)).toEqual(["/my-bills", "/mikrotik-packages", "/client-packages", "/subscription"]);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows mikrotik sync for its own permission»।
  it("Menu items: shows mikrotik sync for its own permission", () => {
    expect(urls(selectMenuItems(menu, access(["mikrotik-sync.access"])))).toEqual([
      "/my-bills",
      "/mikrotik-sync",
      "/subscription",
    ]);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows noc only with monitoring access»।
  it("Menu items: shows noc only with monitoring access", () => {
    expect(urls(selectMenuItems(menu, access(["monitoring.summary"])))).toEqual(["/my-bills", "/noc", "/subscription"]);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows send sms inside communication without the other communication links»।
  it("Menu items: shows send sms inside communication without the other communication links", () => {
    expect(urls(selectMenuItems(menu, access(["sms-send.access"])))).toEqual(["/my-bills", "/sms-send", "/subscription"]);
  });

  // জোন মালিকের (রিসেলার) মেনুতে "আমার হটস্পট" থাকে, কোম্পানির স্টাফের মেনুতে থাকে না, তা যাচাই করি।
  it("Hotspot menu: shows My hotspot to a reseller's staff only, with the pages a zone owner may use", () => {
    const owner = ["hotspot-vouchers.access", "hotspot-sessions.access", "hotspot-sales.access"];
    const hotspot = (items: NavMenuItem[]) => group(items, 48).items?.map((sub) => sub.url);

    expect(hotspot(selectMenuItems(menu, access(owner, { isReseller: true })))).toEqual([
      "/my-hotspot",
      "/hotspot-vouchers",
      "/hotspot-voucher-batches",
      "/hotspot-sessions",
      "/hotspot-sales",
    ]);
    expect(hotspot(selectMenuItems(menu, access(owner)))).not.toContain("/my-hotspot");
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows reseller clients under the reseller menu»।
  it("Menu items: shows reseller clients under the reseller menu", () => {
    const items = selectMenuItems(menu, access(["resellers.clients.report"]));
    const resellers = group(items, 14);

    expect(resellers.items?.map((sub) => sub.url)).toEqual(["/reports/reseller-clients"]);
    expect(urls(items)).not.toContain("/reports/income-expense");
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «does not open a report link from an unrelated permission»।
  it("Menu items: does not open a report link from an unrelated permission", () => {
    expect(urls(selectMenuItems(menu, access(["funds.access"])))).toEqual(["/my-bills", "/funds", "/subscription"]);
    expect(urls(selectMenuItems(menu, access(["reports.access"])))).toEqual([
      "/my-bills",
      "/reports/income-expense",
      "/reports/new-clients",
      "/reports/btrc",
      "/subscription",
    ]);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows a reseller its own subscription and still applies other permissions»।
  it("Menu items: shows a reseller its own subscription and still applies other permissions", () => {
    const items = selectMenuItems(menu, access(true, { isReseller: true }));

    // রিসেলারের নিজের সাবস্ক্রিপশন প্ল্যান আছে, তাই সে নিজের সাবস্ক্রিপশন পাতা দেখে।
    expect(urls(items)).toContain("/subscription");
    expect(urls(items)).toContain("/company-subscriptions");
  });
});

describe("admin menu feature locks", () => {
  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «locks network links without revealing packages or noc»।
  it("Menu items: locks network links without revealing packages or noc", () => {
    const items = selectMenuItems(menu, access([], { subscriptionState: "expired", disabledFeatures: ["network"] }));
    const network = group(items, 17);

    expect(network.disabled).toBe(true);
    expect(network.items?.map((sub) => sub.url)).toEqual([
      "/networks",
      "/mikrotik-sync",
      "/mikrotik-commands",
      "/devices",
      "/device-types",
      "/olts",
      "/onus",
    ]);
    expect(network.items?.every((sub) => sub.disabled)).toBe(true);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «locks noc on the olts feature without locking the rest of network»।
  it("Menu items: locks noc on the olts feature without locking the rest of network", () => {
    const items = selectMenuItems(
      menu,
      access(["networks.access"], { subscriptionState: "expired", disabledFeatures: ["olts"] }),
    );
    const network = group(items, 17);

    expect(network.disabled).toBe(false);
    expect(network.items?.map((sub) => [sub.url, sub.disabled])).toEqual([
      ["/networks", false],
      ["/noc", true],
    ]);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «locks every communication link, including sms, when sms is disabled»।
  it("Menu items: locks every communication link, including sms, when sms is disabled", () => {
    const items = selectMenuItems(menu, access([], { subscriptionState: "expired", disabledFeatures: ["sms"] }));
    const communication = group(items, 15);

    expect(communication.disabled).toBe(true);
    expect(communication.items?.map((sub) => sub.url)).toEqual([
      "/sms-send",
      "/sms-templates",
      "/telegram",
      "/communication-queue",
      "/communication-logs",
    ]);
    expect(communication.items?.every((sub) => sub.disabled)).toBe(true);
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows platform support without tickets, notifications, or the paid support feature»।
  it("Menu items: shows platform support without tickets, notifications, or the paid support feature", () => {
    const items = selectMenuItems(menu, access(["platform-support.access"]));

    expect(urls(items)).toEqual([
      "/my-bills",
      "/subscription",
      "/platform-support?kind=issue",
      "/platform-support?kind=chat",
      "/help",
      "/videos",
    ]);
    expect(group(items, 38).disabled).toBe(false);
    expect(urls(items)).not.toContain("/tickets");
    expect(urls(items)).not.toContain("/platform-support-admin?kind=issue");
  });

  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the platform inbox only with the admin access permission»।
  it("Menu items: shows the platform inbox only with the admin access permission", () => {
    const hidden = selectMenuItems(menu, access(["platform-support.access", "platform-support-admin.reply"]));
    expect(urls(hidden)).not.toContain("/platform-support-admin?kind=issue");

    const visible = selectMenuItems(menu, access(["platform-support-admin.access"]));
    expect(urls(visible)).toEqual([
      "/platform-support-admin?kind=issue",
      "/platform-support-admin?kind=chat",
      "/my-bills",
      "/subscription",
    ]);
    expect(group(visible, 39).disabled).toBe(false);
  });

  // লগইন পেজ সাপোর্টের সেটিং মেনু শুধু নিজের অনুমতিতে দেখায় কিনা যাচাই করি।
  it("Menu items: shows Login page support only with its own permission", () => {
    const inboxOnly = selectMenuItems(menu, access(["platform-support-admin.access"]));
    expect(urls(inboxOnly)).not.toContain("/platform-support-admin/login-support");

    const withSetting = selectMenuItems(menu, access(["platform-support-admin.access", "platform-support-admin.login-support"]));
    expect(urls(withSetting)).toContain("/platform-support-admin/login-support");
  });
});

describe("independent referral sidebar", () => {
  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows only My referrals even when support and other permissions exist»।
  it("Menu items: shows only My referrals even when support and other permissions exist", () => {
    const items = selectMenuItems(menu, access(true, { isIndependentReferral: true }));
    expect(urls(items)).toEqual(["/referrals"]);
  });
  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the referral-only account's history accessible when subscription features are locked»।
  it("Menu items: keeps the referral-only account's history accessible when subscription features are locked", () => {
    const items = selectMenuItems(menu, access(["referrals.access", "platform-support.access"], {
      isIndependentReferral: true, subscriptionState: "expired", disabledFeatures: ["core"],
    }));
    expect(urls(items)).toEqual(["/referrals"]);
    expect(items[0].disabled).toBe(false);
  });
  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «preserves subscription and support for other tenant and reseller sellers»।
  it("Menu items: preserves subscription and support for other tenant and reseller sellers", () => {
    for (const isReseller of [false, true]) {
      const items = selectMenuItems(menu, access(["referrals.access", "platform-support.access"], { isReseller }));
      expect(urls(items)).toContain("/subscription");
      expect(urls(items)).toContain("/platform-support?kind=issue");
      expect(urls(items)).toContain("/referrals");
    }
  });
  // মেনুর বিন্যাস ও অনুমতি যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «does not invent referral permission from a profile flag»।
  it("Menu items: does not invent referral permission from a profile flag", () => {
    expect(selectMenuItems(menu, access([], { isIndependentReferral: true }))).toEqual([]);
  });
});
