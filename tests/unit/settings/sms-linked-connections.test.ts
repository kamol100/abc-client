import { describe, expect, it } from "vitest";
import { readSetting, toPayload } from "@/components/settings/core/values";
import { fieldOf } from "@/components/settings/registry/fields";
import { sectionKeys } from "@/components/settings/registry/sections";
import { SMS_TEMPLATE_TOKENS_BY_TYPE } from "@/components/sms-templates/sms-template-type";

const KEY = "sms_linked_connections";

describe("SMS for linked connections setting", () => {
  // সেটিংটি SMS পাতায় থাকে এবং তিনটি বিকল্প দেয়: আলাদা, মাসিক বিল ও রিমাইন্ডার, সব বিলের বার্তা কি না যাচাই করি।
  it("SMS settings: SMS for linked connections offers Separate, Monthly bill and due reminder, and All bill messages", () => {
    const field = fieldOf(KEY);

    expect(sectionKeys("sms")).toContain(KEY);
    expect(field.kind).toBe("select");
    expect(field.kind === "select" && field.options.map((option) => option.value)).toEqual(["separate", "bills", "all"]);
  });

  // কিছু সংরক্ষিত না থাকলে বা অজানা মান থাকলে "আলাদা" দেখায়; বেছে নেওয়া মান যেমন আছে তেমন সংরক্ষিত হয় কি না যাচাই করি।
  it("SMS for linked connections: nothing saved or an unknown value shows Separate, and a chosen value is saved as it is", () => {
    expect(readSetting(KEY, null)).toBe("separate");
    expect(readSetting(KEY, "")).toBe("separate");
    expect(readSetting(KEY, "everything")).toBe("separate");
    expect(readSetting(KEY, "bills")).toBe("bills");
    expect(readSetting(KEY, "all")).toBe("all");
    expect(toPayload(KEY, "all")).toBe("all");
  });

  // একত্র করা যায় এমন তিন ধরনের টেমপ্লেটে সংযোগ সংখ্যার প্লেসহোল্ডার দেওয়া হয়, অন্য টেমপ্লেটে নয় কি না যাচাই করি।
  it("SMS templates: the connection count placeholder is offered for the bill, the due reminder and the payment SMS only", () => {
    const withCount = Object.entries(SMS_TEMPLATE_TOKENS_BY_TYPE)
      .filter(([, tokens]) => tokens.includes("{{connection_count}}"))
      .map(([type]) => type)
      .sort();

    expect(withCount).toEqual(["invoice_due", "invoice_due_reminder", "payment_received"]);
  });
});
