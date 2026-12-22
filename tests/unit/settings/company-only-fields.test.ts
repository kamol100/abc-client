import { describe, expect, it } from "vitest";
import { isSettingVisible } from "@/components/settings/core/visibility";
import type { SettingKey } from "@/components/settings/registry/fields";

const COMPANY_ONLY_KEYS: SettingKey[] = [
    "device_monitor_interval",
    "device_monitor_fail_threshold",
    "olt_poll_interval",
    "onu_rx_power_low_dbm",
    "auto_active_client_after_payment",
];

describe("company-only settings", () => {
    // মনিটরিং, OLT পোলিং ও "পেমেন্টের পর ক্লায়েন্ট অ্যাক্টিভ" সেটিংস শুধু কোম্পানির; সব অনুমতি থাকলেও রিসেলারের স্টাফ এগুলো দেখে না, কোম্পানির স্টাফ দেখে।
    it.each(COMPANY_ONLY_KEYS)("Company-only setting %s: hide it from reseller staff who hold every permission, and show it to company staff", (key) => {
        const context = (isReseller: boolean) => ({
            hasPermission: () => true,
            valueOf: () => true,
            isReseller,
        });

        expect(isSettingVisible(key, context(true))).toBe(false);
        expect(isSettingVisible(key, context(false))).toBe(true);
    });

    // টেলিগ্রাম বট টোকেন প্রত্যেকের নিজের: রিসেলারের স্টাফ নিজের বট দেখে ও সেট করে, কোম্পানির স্টাফও নিজের বট দেখে।
    it("Telegram bot token: show it to reseller staff and to company staff, each for their own bot", () => {
        const context = (isReseller: boolean) => ({
            hasPermission: () => true,
            valueOf: () => true,
            isReseller,
        });

        expect(isSettingVisible("telegram_bot_token", context(true))).toBe(true);
        expect(isSettingVisible("telegram_bot_token", context(false))).toBe(true);
    });
});
