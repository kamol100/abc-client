import { describe, expect, it } from "vitest";
import {
  checkTextKey,
  healthTone,
  missingSteps,
  openCount,
} from "@/components/system-health/system-health-model";

describe("System health model", () => {
  // সবচেয়ে জরুরি খোলা সমস্যার রং ব্যাজে দেখায় কি না এবং কোনো সমস্যা না থাকলে সবুজ (সুস্থ) হয় কি না যাচাই করি।
  it("Badge colour: the most urgent open problem wins, and no problem is healthy", () => {
    expect(healthTone({ critical: 1, warning: 3, notice: 2 })).toBe("critical");
    expect(healthTone({ critical: 0, warning: 2, notice: 5 })).toBe("warning");
    expect(healthTone({ critical: 0, warning: 0, notice: 1 })).toBe("notice");
    expect(healthTone({ critical: 0, warning: 0, notice: 0 })).toBe("healthy");
    expect(healthTone(undefined)).toBe("healthy");
  });

  // ব্যাজের সংখ্যা তিন ধরনের খোলা সমস্যার যোগফল কি না যাচাই করি।
  it("Badge count: adds critical problems, warnings and notices", () => {
    expect(openCount({ critical: 1, warning: 2, notice: 4 })).toBe(7);
    expect(openCount(undefined)).toBe(0);
  });

  // রিসেলারের জন্য আলাদা লেখা থাকলে সেটি, না থাকলে সাধারণ লেখার কী ব্যবহার হয় কি না যাচাই করি।
  it("Check text: uses the reseller wording when it exists, otherwise the shared wording", () => {
    const exists = (key: string) => key === "system_health.checks.sms_setup.title_reseller";

    expect(checkTextKey(exists, "sms_setup", "title", "reseller")).toBe("system_health.checks.sms_setup.title_reseller");
    expect(checkTextKey(exists, "sms_setup", "title", "company")).toBe("system_health.checks.sms_setup.title");
    expect(checkTextKey(exists, "sms_setup", "why", "reseller")).toBe("system_health.checks.sms_setup.why");
  });

  // API-র কমা দেওয়া তালিকা থেকে বাকি SMS ধাপগুলো আলাদা হয় কি না যাচাই করি।
  it("SMS steps: splits the missing steps the API sends", () => {
    expect(missingSteps("send,gateway")).toEqual(["send", "gateway"]);
    expect(missingSteps("")).toEqual([]);
    expect(missingSteps(null)).toEqual([]);
  });
});
