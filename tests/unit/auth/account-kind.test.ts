import { describe, expect, it } from "vitest";
import {
  accountKindForLoginApi,
  accountKindFromToken,
  CLIENT_AUTH_API,
  isStaffOnlyRejection,
} from "@/lib/auth/account-kind";

describe("account kind", () => {
  // গ্রাহক লগইন API থেকে "client" আর স্টাফ লগইন API থেকে "staff" সেশন ধরা হয় কিনা যাচাই।
  it("Account kind: marks a customer portal login as client and the staff login as staff", () => {
    expect(accountKindForLoginApi(CLIENT_AUTH_API)).toBe("client");
    expect(accountKindForLoginApi("/auth/login")).toBe("staff");
  });

  // টোকেনে ধরন না থাকলে (পুরনো সেশন) বা ভুল মান থাকলে null ফেরত দেয় কিনা যাচাই।
  it("Account kind: reads the kind from a session token and returns null for older sessions", () => {
    expect(accountKindFromToken({ account_kind: "client" })).toBe("client");
    expect(accountKindFromToken({ account_kind: "staff" })).toBe("staff");
    expect(accountKindFromToken({ token: "abc" })).toBeNull();
    expect(accountKindFromToken({ account_kind: "admin" })).toBeNull();
    expect(accountKindFromToken(null)).toBeNull();
  });

  // API-র 403 "staff_only" উত্তর চেনা যায়, অন্য ত্রুটি নয় — তা যাচাই।
  it("Account kind: recognises the staff-only rejection and nothing else", () => {
    expect(isStaffOnlyRejection({ success: false, status: 403, code: "staff_only" })).toBe(true);
    expect(isStaffOnlyRejection({ success: false, status: 403, code: "account_locked" })).toBe(false);
    expect(isStaffOnlyRejection({ success: true, data: {} })).toBe(false);
    expect(isStaffOnlyRejection(undefined)).toBe(false);
  });
});
