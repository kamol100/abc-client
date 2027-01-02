import { describe, expect, it } from "vitest";
import { getPageTitleKey } from "@/app/(dashboard)/dashboard-breadcrumb";

describe("dashboard breadcrumb title", () => {
  // টিকিট দেখার পেজে ব্রেডক্রাম্বে "Dashboard" না দেখিয়ে "Ticket Details" দেখায় কিনা যাচাই করা
  it("names the ticket view page Ticket Details", () => {
    expect(getPageTitleKey("/tickets/view/a31d4c06-39d9-4e63-ae9b-a64506adfad1")).toBe("ticket.view_title");
  });

  // নিজস্ব নাম নেই এমন পেজে সবচেয়ে কাছের প্যারেন্ট পেজের নাম দেখায় কিনা যাচাই করা
  it("names a page without its own entry after its nearest known parent page", () => {
    expect(getPageTitleKey("/clients/create")).toBe("menu.clients.title");
    expect(getPageTitleKey("/products/in/12")).toBe("menu.products.title");
    expect(getPageTitleKey("/client/tickets/7")).toBe("menu.tickets.title");
  });

  // কোনো পরিচিত প্যারেন্ট না থাকলে তবেই "Dashboard" দেখায় কিনা যাচাই করা
  it("falls back to Dashboard only when no parent page is known", () => {
    expect(getPageTitleKey("/dashboard")).toBe("menu.dashboard.title");
    expect(getPageTitleKey("/unknown/page")).toBe("menu.dashboard.title");
  });

  // সাবস্ক্রিপশনের প্ল্যাটফর্ম পেজগুলোতে "Dashboard" না দেখিয়ে মেনুর নাম দেখায় কিনা যাচাই করা
  it("names the subscription pages after their menu entries", () => {
    expect(getPageTitleKey("/subscription-rollout")).toBe("menu.subscription.rollout");
    expect(getPageTitleKey("/company-subscriptions")).toBe("menu.subscription.companies");
    expect(getPageTitleKey("/subscription")).toBe("menu.subscription.title");
  });

  // হেল্প ম্যানেজমেন্টের তিনটি পাতার ব্রেডক্রাম্বে নিজের নাম আসে, ড্যাশবোর্ড নয় কিনা যাচাই।
  it("names the Help management pages after their menu entries", () => {
    expect(getPageTitleKey("/help-management")).toBe("help.management.articles");
    expect(getPageTitleKey("/help-management/categories")).toBe("help.management.categories");
    expect(getPageTitleKey("/help-management/statistics")).toBe("help.stats.title");
    expect(getPageTitleKey("/help-management/preview/12")).toBe("help.management.articles");
  });

  // হটস্পটের জোন ও প্যাকেজ পেজে "Dashboard" না দেখিয়ে পেজের নিজের নাম দেখায় কিনা যাচাই করা
  it("names the hotspot pages after their own titles", () => {
    expect(getPageTitleKey("/hotspot-zones")).toBe("hotspot.zone.title");
    expect(getPageTitleKey("/hotspot-packages")).toBe("hotspot.package.title");
    expect(getPageTitleKey("/hotspot-vouchers")).toBe("hotspot.voucher.title");
    expect(getPageTitleKey("/hotspot-voucher-batches")).toBe("hotspot.voucher.batch.title");
    expect(getPageTitleKey("/hotspot-sessions")).toBe("hotspot.session.title");
    expect(getPageTitleKey("/hotspot-sales")).toBe("hotspot.sale.title");
    expect(getPageTitleKey("/my-hotspot")).toBe("hotspot.owner.title");
  });
});
