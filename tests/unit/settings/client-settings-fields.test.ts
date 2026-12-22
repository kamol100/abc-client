import { describe, expect, it } from "vitest";
import { validateSetting } from "@/components/settings/core/values";
import { isSettingVisible } from "@/components/settings/core/visibility";
import { fieldOf } from "@/components/settings/registry/fields";
import { sectionKeys } from "@/components/settings/registry/sections";

const CLIENT_SETTINGS_FIELDS = [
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
] as const;

describe("client settings fields", () => {
    // ক্লায়েন্ট লিস্টের ⚙ ডায়ালগে জেনারেল সেটিংসের ক্লায়েন্ট ফিল্ডগুলো একই ক্রমে থাকে, তারপর সারির অ্যাকশন স্টাইল ও ফিল্টারের অবস্থান থাকে কি না যাচাই করি।
    it("Client settings fields: keeps the client fields from general settings in that order, then row actions and the filter position", () => {
        expect(sectionKeys("list_clients")).toEqual([...CLIENT_SETTINGS_FIELDS, "row_actions_clients", "filter_position_clients"]);
        expect(sectionKeys("general")).toEqual(expect.arrayContaining([...CLIENT_SETTINGS_FIELDS]));
        expect(sectionKeys("list_clients")).not.toContain("invoice_prefix");
    });

    // "ক্লায়েন্টের পরবর্তী আইডি" ও "এসআইডি প্রিফিক্স" রিসেলারের স্টাফ ও কোম্পানির স্টাফ দুজনেই দেখে; আলাদা কোনো অনুমতি লাগে না।
    it("Client next ID and SID prefix: show them to reseller staff and to company staff, with no extra permission", () => {
        const context = (isReseller: boolean) => ({
            hasPermission: () => false,
            valueOf: () => null,
            isReseller,
        });

        expect(isSettingVisible("client_next_id", context(true))).toBe(true);
        expect(isSettingVisible("client_sid_prefix", context(true))).toBe(true);
        expect(isSettingVisible("client_next_id", context(false))).toBe(true);
        expect(isSettingVisible("client_sid_prefix", context(false))).toBe(true);
    });

    // "ক্লায়েন্ট রিচার্জে ইনভয়েস তৈরি" শুধু রিসেলারের স্টাফ দেখে; কোম্পানির স্টাফ দেখে না।
    it("Create invoice when recharge client: show it to reseller staff only, off by default", () => {
        const context = (isReseller: boolean) => ({
            hasPermission: () => true,
            valueOf: () => null,
            isReseller,
        });

        expect(isSettingVisible("reseller_recharge_creates_invoice", context(true))).toBe(true);
        expect(isSettingVisible("reseller_recharge_creates_invoice", context(false))).toBe(false);
        expect(fieldOf("reseller_recharge_creates_invoice")).toMatchObject({ kind: "toggle", default: false });
    });

    // "টার্মিনেশন তারিখে ক্লায়েন্ট অটো ইনঅ্যাক্টিভ" কোম্পানির স্টাফ দেখে; রিসেলারের স্টাফ দেখে না, কারণ কোম্পানি রিসেলার লিস্ট থেকে সেট করে।
    it("Auto inactive client on termination date: show it to company staff and hide it from reseller staff", () => {
        const context = (isReseller: boolean) => ({
            hasPermission: () => true,
            valueOf: () => null,
            isReseller,
        });

        expect(isSettingVisible("auto_inactive_client_termination_date", context(false))).toBe(true);
        expect(isSettingVisible("auto_inactive_client_termination_date", context(true))).toBe(false);
    });

    // ইনভয়েস-ডিউ বা টার্মিনেশন-তারিখ, যেকোনো একটি সুইচ চালু থাকলে "ক্লায়েন্ট অটো ইনঅ্যাক্টিভ সময়" দেখায়।
    it.each([
        [[], false],
        [["auto_inactive_client_invoice_due"], true],
        [["auto_inactive_client_termination_date"], true],
        [["auto_inactive_client_invoice_due", "auto_inactive_client_termination_date"], true],
    ])("Client auto inactive time: With %j switched on for company staff: shown is %j", (switchedOn, shown) => {
        const visible = isSettingVisible("auto_inactive_client_time", {
            hasPermission: () => true,
            valueOf: (key) => (switchedOn as string[]).includes(key),
            isReseller: false,
        });

        expect(visible).toBe(shown);
    });

    // রিসেলারের স্টাফ টার্মিনেশন-তারিখ সুইচ দেখে না, তাই শুধু সেটি চালু থাকলে তারা সময়ের সেটিংও দেখে না।
    it("Client auto inactive time: hide it from reseller staff when only the termination-date switch, which they cannot see, is on", () => {
        const visible = isSettingVisible("auto_inactive_client_time", {
            hasPermission: () => true,
            valueOf: (key) => key === "auto_inactive_client_termination_date",
            isReseller: true,
        });

        expect(visible).toBe(false);
    });

    // "ক্লায়েন্ট অটো ইনঅ্যাক্টিভ সময়" শুধু কোম্পানির; ইনভয়েস-ডিউ সুইচ চালু থাকলেও রিসেলারের স্টাফ এটি দেখে না, কোম্পানির স্টাফ দেখে।
    it("Client auto inactive time: hide it from reseller staff even when their invoice-due switch is on, and show it to company staff", () => {
        const context = (isReseller: boolean) => ({
            hasPermission: () => true,
            valueOf: (key: string) => key === "auto_inactive_client_invoice_due",
            isReseller,
        });

        expect(isSettingVisible("auto_inactive_client_time", context(true))).toBe(false);
        expect(isSettingVisible("auto_inactive_client_time", context(false))).toBe(true);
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

    // ক্লায়েন্ট এসআইডি প্রিফিক্সে শুধু ইংরেজি অক্ষর, সংখ্যা, - ও _ চলে, সর্বোচ্চ ১০টি; খালি মানে প্রিফিক্স নেই।
    it.each([
        ["ISP", null],
        ["Ab1-_Cd2-9", null],
        ["", null],
        ["IS P", "settings.fields.client_sid_prefix.errors.format"],
        ["ISP#", "settings.fields.client_sid_prefix.errors.format"],
        ["ABCDEFGHIJK", "settings.fields.client_sid_prefix.errors.format"],
    ])("Client SID prefix: Type %j: report %j", (typed, problem) => {
        expect(validateSetting("client_sid_prefix", typed)).toBe(problem);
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
        // The invoices dialog also holds the pay page switch.
        const own = section === "list_invoices" ? [key, "pay_page_choose_bills"] : [key];
        expect(sectionKeys(section).filter((name) => !name.startsWith("row_actions_"))).toEqual([...own, position]);
    });
});
