import { describe, expect, it } from "vitest";
import { buildMenuConfig, selectMenuItems, type MenuAccess } from "@/hooks/use-menu-items";

const menu = buildMenuConfig((key) => key);

type Extra = Partial<Pick<MenuAccess, "subscriptionState" | "disabledFeatures">>;

const group = (id: number, permissions: string[], isReseller: boolean, extra: Extra = {}) => {
    const allow = new Set(permissions);
    const access: MenuAccess = { hasPermission: (permission) => allow.has(permission), isReseller, ...extra };
    return selectMenuItems(menu, access).find((item) => item.id === id);
};

const billingLinks = (permissions: string[], isReseller: boolean): string[] =>
    group(9, permissions, isReseller)?.items?.map((sub) => sub.url) ?? [];

const resellerGroupId = menu.find((item) => item.items?.some((sub) => sub.url === "/reseller-subscription-billing"))?.id ?? -1;
const subscriptionGroupId = menu.find((item) => item.items?.some((sub) => sub.url === "/subscription-invoices"))?.id ?? -1;

describe("My bills menu link", () => {
    // কোম্পানি ও রিসেলার — দুজনেই কোনো অনুমতি ছাড়া "My Bills" লিংক দেখে কিনা যাচাই করি।
    it("My bills menu - Company or reseller staff: shows the link without any permission", () => {
        expect(billingLinks([], false)).toEqual(["/my-bills"]);
        expect(billingLinks([], true)).toEqual(["/my-bills"]);
        expect(billingLinks(["invoices.access"], true)).toEqual(["/invoices", "/my-bills"]);
    });

    // প্ল্যাটফর্মকে কেউ বিল করে না, তাই প্ল্যাটফর্মের স্টাফ লিংকটি দেখে না — তা যাচাই করি।
    it("My bills menu - Platform staff: hides the link", () => {
        expect(billingLinks(["company-subscriptions.access"], false)).toEqual([]);
        expect(billingLinks(["invoices.access", "company-subscriptions.access"], false)).toEqual(["/invoices"]);
    });

    // বিলিং ফিচার লক থাকলেও নিজের বিলের লিংক খোলা থাকে, অন্য লিংক বন্ধ থাকে — তা যাচাই করি।
    it("My bills menu - Billing feature locked: keeps the link open while the other links are locked", () => {
        const locked = group(9, ["invoices.access"], false, { subscriptionState: "expired", disabledFeatures: ["billing"] });
        const byUrl = Object.fromEntries((locked?.items ?? []).map((sub) => [sub.url, sub.disabled ?? false]));

        expect(byUrl["/my-bills"]).toBe(false);
        expect(byUrl["/invoices"]).toBe(true);
        expect(locked?.disabled).toBe(false);
    });
});

describe("Subscription billing menu links", () => {
    // কোম্পানির স্টাফ নিজের অনুমতি থাকলে রিসেলারদের সাবস্ক্রিপশন পেজের লিংক দেখে, রিসেলার দেখে না — তা যাচাই করি।
    it("Resellers' subscriptions menu - Company staff with its own permission: shows the link, a reseller does not see it", () => {
        const urls = (isReseller: boolean) =>
            group(resellerGroupId, ["resellers.subscription-billing"], isReseller)?.items?.map((sub) => sub.url) ?? [];

        expect(urls(false)).toEqual(["/reseller-subscription-billing"]);
        expect(urls(true)).not.toContain("/reseller-subscription-billing");
    });

    // শুধু রিসেলার তালিকার অনুমতি থাকলে রিসেলারদের সাবস্ক্রিপশনের লিংক দেখা যায় না, তালিকার লিংক দেখা যায় — তা যাচাই করি।
    it("Resellers' subscriptions menu - Reseller list permission only: shows the reseller list, hides the subscriptions link", () => {
        const urls = group(resellerGroupId, ["resellers.access"], false)?.items?.map((sub) => sub.url) ?? [];

        expect(urls).toContain("/resellers");
        expect(urls).not.toContain("/reseller-subscription-billing");
    });

    // প্ল্যাটফর্মের স্টাফ সাবস্ক্রিপশন মেনুতে ইনভয়েসের লিংক দেখে কিনা যাচাই করি।
    it("Subscription invoices menu - Platform staff: shows the link", () => {
        const urls = group(subscriptionGroupId, ["company-subscriptions.access"], false)?.items?.map((sub) => sub.url) ?? [];

        expect(urls).toContain("/subscription-invoices");
    });
});
