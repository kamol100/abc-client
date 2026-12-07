import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  IMPERSONATION_STATE_KEY,
  ORIGINAL_TOKEN_KEY,
  clearImpersonationStorage,
} from "@/lib/auth/impersonation-storage";
import { signOutStaff } from "@/lib/auth/staff-sign-out";

const adminLogoutMock = vi.fn();

vi.mock("@/lib/actions", () => ({
  adminLogout: (...args: unknown[]) => adminLogoutMock(...args),
}));

describe("signOutStaff", () => {
  beforeEach(() => {
    adminLogoutMock.mockReset();
    adminLogoutMock.mockResolvedValue(undefined);
    window.localStorage.clear();
  });

  // স্টাফ লগআউট করলে ইমপারসোনেশনের জন্য ব্রাউজারে রাখা আগের অ্যাকাউন্টের টোকেন ও অবস্থা মুছে যায় এবং সার্ভার সেশন শেষ হয় কি না যাচাই করি।
  it("Staff logout: removes the kept impersonation token and state, then ends the session", async () => {
    window.localStorage.setItem(ORIGINAL_TOKEN_KEY, "kept-token");
    window.localStorage.setItem(IMPERSONATION_STATE_KEY, JSON.stringify({ is_impersonating: true }));
    window.localStorage.setItem("unrelated-preference", "stays");

    await signOutStaff();

    expect(window.localStorage.getItem(ORIGINAL_TOKEN_KEY)).toBeNull();
    expect(window.localStorage.getItem(IMPERSONATION_STATE_KEY)).toBeNull();
    expect(window.localStorage.getItem("unrelated-preference")).toBe("stays");
    expect(adminLogoutMock).toHaveBeenCalledTimes(1);
  });

  // ব্রাউজার স্টোরেজ ব্লক থাকলেও মুছে ফেলার ধাপ কোনো ত্রুটি ছাড়াই শেষ হয় কি না যাচাই করি।
  it("Impersonation storage cleanup: does not fail when browser storage is blocked", () => {
    const removeItem = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => clearImpersonationStorage()).not.toThrow();

    removeItem.mockRestore();
  });
});
