import { describe, expect, it } from "vitest";
import { isSettingVisible } from "@/components/settings/core/visibility";
import { fieldOf } from "@/components/settings/registry/fields";
import { sectionKeys } from "@/components/settings/registry/sections";

const CLIENT_SETTINGS_FIELDS = [
    "client_next_id",
    "payment_deadline",
    "auto_inactive_client_invoice_due",
    "auto_inactive_client_time",
    "client_view_open_mode",
    "client_edit_open_on_new_tab",
    "create_invoice_billing_type_auto",
] as const;

describe("client settings fields", () => {
    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the client fields from general settings in that order, then the filter position»।
    it("Client settings fields: keeps the client fields from general settings in that order, then the filter position", () => {
        expect(sectionKeys("list_clients")).toEqual([...CLIENT_SETTINGS_FIELDS, "filter_position_clients"]);
        expect(sectionKeys("general")).toEqual(expect.arrayContaining([...CLIENT_SETTINGS_FIELDS]));
        expect(sectionKeys("list_clients")).not.toContain("invoice_prefix");
    });

    // রিসেলারের স্টাফ শুধু অনুমতি পেলে "ক্লায়েন্টের পরবর্তী আইডি" সেটিং দেখে; কোম্পানির স্টাফ সবসময় দেখে।
    it("Client next ID: hide it from reseller staff until they get the permission, and always show it to company staff", () => {
        const context = (allowed: string[], isReseller: boolean) => ({
            hasPermission: (permission: string) => allowed.includes(permission),
            valueOf: () => null,
            isReseller,
        });

        expect(isSettingVisible("client_next_id", context([], true))).toBe(false);
        expect(isSettingVisible("client_next_id", context(["resellers.client-next-id"], true))).toBe(true);
        expect(isSettingVisible("client_next_id", context([], false))).toBe(true);
    });

    // "ক্লায়েন্টের পরবর্তী আইডি"-র ব্যাখ্যা লেবেলের নিচে নয়, ইনফো বাটনের পপআপে থাকে।
    it("Client next ID: explain it from the info button and not in a line under the label", () => {
        const field = fieldOf("client_next_id");

        expect(field.description).toBeUndefined();
        expect(field.info?.map((part) => part.text)).toEqual([
            "settings.fields.client_next_id.info.what.text",
            "settings.fields.client_next_id.info.off.text",
        ]);
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps %s available from general settings and its list's ⚙ dialog»।
    it.each([
        ["invoice_prefix", "list_invoices", "filter_position_invoices"],
        ["pid_prefix", "list_payments", "filter_position_payments"],
        ["expense_id_prefix", "list_expenses", "filter_position_expenses"],
        ["tns_id_prefix", "list_fund_transactions", "filter_position_fund_transactions"],
        ["product_code_prefix", "list_products", "filter_position_products"],
        ["ticket_code_prefix", "list_tickets", "filter_position_tickets"],
    ] as const)("Client settings fields: keeps %s available from general settings and its list's ⚙ dialog", (key, section, position) => {
        expect(sectionKeys("general")).toContain(key);
        expect(sectionKeys(section)).toEqual([key, position]);
    });
});
