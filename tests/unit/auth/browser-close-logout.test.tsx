import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserCloseLogout } from "@/components/login/browser-close-logout";
import { isStaffTabMarked, markStaffTab } from "@/lib/auth/staff-tab-presence";

const adminLogoutMock = vi.fn();
let settingValue: unknown = 1;

vi.mock("@/lib/actions", () => ({
  adminLogout: (...args: unknown[]) => adminLogoutMock(...args),
}));

vi.mock("@/context/app-provider", () => ({
  useSetting: () => settingValue,
}));

/** A browser where the staff app is, or is not, open in another tab. */
function stubOtherTab(open: boolean) {
  const locks = {
    request: vi.fn(() => new Promise(() => {})),
    query: vi.fn(async () => ({ held: open ? [{ name: "isp.staff-tab", mode: "shared" }] : [], pending: [] })),
  };
  vi.stubGlobal("navigator", { ...window.navigator, locks });
  return locks;
}

describe("log out when the browser is closed", () => {
  beforeEach(() => {
    adminLogoutMock.mockReset();
    adminLogoutMock.mockResolvedValue(undefined);
    settingValue = 1;
    window.sessionStorage.clear();
    vi.stubGlobal("location", { origin: "http://vp.isp.test", assign: vi.fn() });
  });

  // সেটিং চালু, ট্যাবটি নিজে লগইন করেনি এবং অন্য কোনো স্টাফ ট্যাব খোলা নেই: স্টাফ লগআউট হয়ে লগইন পেজে যায় কি না যাচাই করি।
  it("Setting on, every staff tab was closed: log out and open the staff login", async () => {
    stubOtherTab(false);

    render(<BrowserCloseLogout />);

    await waitFor(() => expect(window.location.assign).toHaveBeenCalledWith("http://vp.isp.test/admin"));
    expect(adminLogoutMock).toHaveBeenCalledTimes(1);
    expect(isStaffTabMarked()).toBe(false);
  });

  // সেটিং চালু, কিন্তু অন্য একটি স্টাফ ট্যাব খোলা আছে: নতুন ট্যাব লগইন অবস্থায় থাকে এবং নিজেকে চিহ্নিত করে কি না যাচাই করি।
  it("Setting on, another staff tab is open: stay logged in and mark the new tab", async () => {
    const locks = stubOtherTab(true);

    render(<BrowserCloseLogout />);

    await waitFor(() => expect(isStaffTabMarked()).toBe(true));
    expect(locks.request).toHaveBeenCalledTimes(1);
    expect(adminLogoutMock).not.toHaveBeenCalled();
    expect(window.location.assign).not.toHaveBeenCalled();
  });

  // সেটিং চালু এবং ট্যাবটি নিজেই লগইন করেছে (রিফ্রেশ বা একই ট্যাবে নেভিগেশন): অন্য ট্যাব খোঁজা ছাড়াই লগইন থাকে কি না যাচাই করি।
  it("Setting on, this tab signed in itself: stay logged in without asking other tabs", async () => {
    const locks = stubOtherTab(false);
    markStaffTab();

    render(<BrowserCloseLogout />);

    await waitFor(() => expect(locks.request).toHaveBeenCalledTimes(1));
    expect(locks.query).not.toHaveBeenCalled();
    expect(adminLogoutMock).not.toHaveBeenCalled();
  });

  // সেটিং বন্ধ: কোনো ট্যাব খোলা না থাকলেও লগআউট হয় না, আর ট্যাবটি চিহ্নিত হয় যাতে পরে সেটিং চালু করলে এটি গণনায় আসে।
  it("Setting off, every staff tab was closed: stay logged in and mark the tab", async () => {
    const locks = stubOtherTab(false);
    settingValue = 0;

    render(<BrowserCloseLogout />);

    await waitFor(() => expect(locks.request).toHaveBeenCalledTimes(1));
    expect(isStaffTabMarked()).toBe(true);
    expect(locks.query).not.toHaveBeenCalled();
    expect(adminLogoutMock).not.toHaveBeenCalled();
  });
});
