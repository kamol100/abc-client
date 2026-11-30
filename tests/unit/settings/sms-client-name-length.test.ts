import { describe, expect, it } from "vitest";
import { readSetting, toPayload, validateSetting } from "@/components/settings/core/values";
import { fieldOf } from "@/components/settings/registry/fields";
import { sectionKeys } from "@/components/settings/registry/sections";

const KEY = "sms_client_name_length";

describe("SMS client name length setting", () => {
  // সেটিং কখনো সেভ না হলে বা খালি সেভ হলে বক্স খালি থাকে (পুরো নাম যাবে) কি না দেখি।
  it("SMS client name length: show an empty box when the setting was never saved or was saved empty", () => {
    expect(readSetting(KEY, undefined)).toBe("");
    expect(readSetting(KEY, null)).toBe("");
    expect(readSetting(KEY, "")).toBe("");
  });

  // সেভ করা সংখ্যা যেমন আছে তেমন দেখায় কি না দেখি।
  it("SMS client name length: show the saved number", () => {
    expect(readSetting(KEY, 20)).toBe("20");
    expect(readSetting(KEY, "8")).toBe("8");
  });

  // খালি বক্স null হিসেবে আর সংখ্যা number হিসেবে API-তে যায় কি না দেখি।
  it("SMS client name length: send null for an empty box and a number otherwise", () => {
    expect(toPayload(KEY, "")).toBeNull();
    expect(toPayload(KEY, "20")).toBe(20);
  });

  // ১ থেকে ১০০-এর বাইরের সংখ্যা সেভ হতে দেয় না, খালি মান দেয়—এটা দেখি।
  it("SMS client name length: accept 1 to 100 or empty and reject anything outside", () => {
    expect(validateSetting(KEY, "")).toBeNull();
    expect(validateSetting(KEY, "1")).toBeNull();
    expect(validateSetting(KEY, "100")).toBeNull();
    expect(validateSetting(KEY, "0")).toBe("settings.fields.sms_client_name_length.errors.range");
    expect(validateSetting(KEY, "101")).toBe("settings.fields.sms_client_name_length.errors.range");
  });

  // সেটিংটি SMS পেজের শুরুতে আছে এবং তথ্য (i) বাটনের লেখা আছে কি না দেখি।
  it("SMS client name length: sit first on the SMS settings page with an info text", () => {
    expect(sectionKeys("sms")[0]).toBe(KEY);
    expect(fieldOf(KEY).info?.map((part) => part.text)).toEqual([
      "settings.fields.sms_client_name_length.info.what.text",
      "settings.fields.sms_client_name_length.info.empty.text",
      "settings.fields.sms_client_name_length.info.example.text",
    ]);
  });
});
