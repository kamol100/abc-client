import { describe, expect, it } from "vitest";
import { readSetting as normalizeSettingValueForForm } from "@/components/settings/core/values";
import { fieldOf } from "@/components/settings/registry/fields";
import { sectionKeys as getSectionFieldKeys } from "@/components/settings/registry/sections";

describe("expense id prefix setting", () => {
    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «sits with the other id prefixes on the general settings form»।
    it("Expense ID prefix: sits with the other id prefixes on the general settings form", () => {
        expect(getSectionFieldKeys("general")).toEqual([
            "invoice_prefix",
            "pid_prefix",
            "expense_id_prefix",
            "tns_id_prefix",
            "product_code_prefix",
            "ticket_code_prefix",
            "client_next_id",
            "client_sid_prefix",
            "payment_deadline",
            "auto_inactive_client_invoice_due",
            "auto_inactive_client_termination_date",
            "auto_inactive_client_time",
            "auto_active_client_after_payment",
            "client_edit_open_on_new_tab",
            "create_invoice_billing_type_auto",
            "client_router_portal",
            "books_closed_until",
            "logout_on_browser_close",
            "session_expire_minutes",
            "top_bar_show_support",
            "top_bar_show_notifications",
            "top_bar_show_system_health",
            "top_bar_show_notices",
        ]);
        expect(getSectionFieldKeys("general")[2]).toBe("expense_id_prefix");
        expect(fieldOf("expense_id_prefix").kind).toBe("text");
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows EXP when the company has not saved a prefix»।
    it("Expense ID prefix: shows EXP when the company has not saved a prefix", () => {
        expect(normalizeSettingValueForForm("expense_id_prefix", undefined)).toBe("EXP");
        expect(normalizeSettingValueForForm("expense_id_prefix", null)).toBe("EXP");
        expect(normalizeSettingValueForForm("expense_id_prefix", "")).toBe("EXP");
        expect(normalizeSettingValueForForm("expense_id_prefix", "   ")).toBe("EXP");
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps a saved prefix»।
    it("Expense ID prefix: keeps a saved prefix", () => {
        expect(normalizeSettingValueForForm("expense_id_prefix", "BILL")).toBe("BILL");
        expect(normalizeSettingValueForForm("expense_id_prefix", " exp ")).toBe("exp");
    });
});

describe("fund transaction id prefix setting", () => {
    // ফান্ড ট্রানজেকশন আইডির প্রিফিক্স সেট না থাকলে ডিফল্ট TNS দেখায় কিনা যাচাই করি।
    it("Fund transaction ID prefix: shows TNS when the company has not saved a prefix", () => {
        expect(fieldOf("tns_id_prefix").kind).toBe("text");
        expect(normalizeSettingValueForForm("tns_id_prefix", undefined)).toBe("TNS");
        expect(normalizeSettingValueForForm("tns_id_prefix", null)).toBe("TNS");
        expect(normalizeSettingValueForForm("tns_id_prefix", "   ")).toBe("TNS");
    });

    // সেভ করা প্রিফিক্স অপরিবর্তিত (ট্রিম করে) থাকে কিনা যাচাই করি।
    it("Fund transaction ID prefix: keeps a saved prefix", () => {
        expect(normalizeSettingValueForForm("tns_id_prefix", "FT")).toBe("FT");
        expect(normalizeSettingValueForForm("tns_id_prefix", " trx ")).toBe("trx");
    });
});

describe("product code prefix setting", () => {
    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows PRO when the company has not saved a prefix»।
    it("Expense ID prefix: shows PRO when the company has not saved a prefix", () => {
        expect(normalizeSettingValueForForm("product_code_prefix", undefined)).toBe("PRO");
        expect(normalizeSettingValueForForm("product_code_prefix", null)).toBe("PRO");
        expect(normalizeSettingValueForForm("product_code_prefix", "")).toBe("PRO");
        expect(normalizeSettingValueForForm("product_code_prefix", "   ")).toBe("PRO");
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps a saved prefix»।
    it("Expense ID prefix: keeps a saved prefix", () => {
        expect(normalizeSettingValueForForm("product_code_prefix", "SKU")).toBe("SKU");
        expect(normalizeSettingValueForForm("product_code_prefix", " pro ")).toBe("pro");
    });
});

describe("ticket code prefix setting", () => {
    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows TKT when the company has not saved a prefix»।
    it("Expense ID prefix: shows TKT when the company has not saved a prefix", () => {
        expect(normalizeSettingValueForForm("ticket_code_prefix", undefined)).toBe("TKT");
        expect(normalizeSettingValueForForm("ticket_code_prefix", null)).toBe("TKT");
        expect(normalizeSettingValueForForm("ticket_code_prefix", "")).toBe("TKT");
        expect(normalizeSettingValueForForm("ticket_code_prefix", "   ")).toBe("TKT");
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps a saved prefix»।
    it("Expense ID prefix: keeps a saved prefix", () => {
        expect(normalizeSettingValueForForm("ticket_code_prefix", "SUP")).toBe("SUP");
        expect(normalizeSettingValueForForm("ticket_code_prefix", " tkt ")).toBe("tkt");
    });
});
