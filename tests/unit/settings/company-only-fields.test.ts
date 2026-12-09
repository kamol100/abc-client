import { describe, expect, it } from "vitest";
import { isSettingVisible } from "@/components/settings/core/visibility";
import type { SettingKey } from "@/components/settings/registry/fields";

const COMPANY_ONLY_KEYS: SettingKey[] = [
    "device_monitor_interval",
    "device_monitor_fail_threshold",
    "olt_poll_interval",
    "onu_rx_power_low_dbm",
    "telegram_bot_token",
];

describe("company-only settings", () => {
    // মনিটরিং, OLT পোলিং ও টেলিগ্রাম বট টোকেন শুধু কোম্পানির; সব অনুমতি থাকলেও রিসেলারের স্টাফ এগুলো দেখে না, কোম্পানির স্টাফ দেখে।
    it.each(COMPANY_ONLY_KEYS)("Company-only setting %s: hide it from reseller staff who hold every permission, and show it to company staff", (key) => {
        const context = (isReseller: boolean) => ({
            hasPermission: () => true,
            valueOf: () => true,
            isReseller,
        });

        expect(isSettingVisible(key, context(true))).toBe(false);
        expect(isSettingVisible(key, context(false))).toBe(true);
    });
});
