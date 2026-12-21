import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IdleLogout } from "@/components/login/idle-logout";
import { lastSessionActivity, markSessionActive, sessionIdleExpired } from "@/lib/auth/session-idle";

const adminLogoutMock = vi.fn();
const useFetchMock = vi.fn();
let settingValue: unknown = 15;

vi.mock("@/lib/actions", () => ({
  adminLogout: (...args: unknown[]) => adminLogoutMock(...args),
}));

vi.mock("@/app/actions", () => ({
  useFetch: (...args: unknown[]) => useFetchMock(...args),
}));

vi.mock("@/context/app-provider", () => ({
  useSetting: () => settingValue,
}));

const MINUTE = 60_000;

/** The person does something on the page. */
function useApp() {
  window.dispatchEvent(new Event("pointerdown"));
}

/** Lets the promises of a log out or a report finish. */
async function settle() {
  await vi.advanceTimersByTimeAsync(0);
}

describe("session expire time", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T10:00:00Z"));
    adminLogoutMock.mockReset();
    adminLogoutMock.mockResolvedValue(undefined);
    useFetchMock.mockReset();
    useFetchMock.mockResolvedValue({ success: true });
    settingValue = 15;
    window.localStorage.clear();
    vi.stubGlobal("location", { origin: "http://vp.isp.test", assign: vi.fn() });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // সময় সেট করা আছে এবং স্টাফ সময়ের মধ্যে অ্যাপ ব্যবহার করছে: লগইন থাকে, ব্যবহারের সময় সংরক্ষণ হয় এবং API-কে জানানো হয় কি না যাচাই করি।
  it("Time set, the app is used within the time: stay logged in and report the use to the API", async () => {
    markSessionActive();
    render(<IdleLogout />);

    vi.advanceTimersByTime(14 * MINUTE);
    useApp();
    await settle();

    expect(lastSessionActivity()).toBe(Date.now());
    expect(useFetchMock).toHaveBeenCalledWith({ url: "/session/activity", method: "POST" });
    expect(adminLogoutMock).not.toHaveBeenCalled();
    expect(window.location.assign).not.toHaveBeenCalled();
  });

  // সময় পার হওয়ার পর পেজ নিজে থেকে কিছু করে না; স্টাফ প্রথমবার কিছু করলেই লগআউট হয়ে স্টাফ লগইন পেজ খোলে কি না যাচাই করি।
  it("Time over: the page waits, and the first use logs out and opens the staff login", async () => {
    markSessionActive();
    render(<IdleLogout />);

    vi.advanceTimersByTime(16 * MINUTE);
    await settle();
    expect(window.location.assign).not.toHaveBeenCalled();

    useApp();
    await settle();

    expect(adminLogoutMock).toHaveBeenCalledTimes(1);
    expect(window.location.assign).toHaveBeenCalledWith("http://vp.isp.test/admin");
    expect(useFetchMock).not.toHaveBeenCalled();
  });

  // অন্য ট্যাবে অ্যাপ ব্যবহার হলে এই ট্যাবও লগইন থাকে কি না যাচাই করি (সব ট্যাবের একটাই ঘড়ি)।
  it("Time set, the app was used in another tab: this tab stays logged in", async () => {
    markSessionActive();
    render(<IdleLogout />);

    vi.advanceTimersByTime(14 * MINUTE);
    markSessionActive(); // another tab
    vi.advanceTimersByTime(14 * MINUTE);
    useApp();
    await settle();

    expect(adminLogoutMock).not.toHaveBeenCalled();
  });

  // সময় পার হওয়ার পর পেজ খোলা হলে (ব্রাউজার আবার খোলা) সাথে সাথে লগআউট হয় কি না যাচাই করি।
  it("Page opened after the time is over: log out at once", async () => {
    markSessionActive(Date.now() - 16 * MINUTE);

    render(<IdleLogout />);
    await settle();

    expect(adminLogoutMock).toHaveBeenCalledTimes(1);
    expect(window.location.assign).toHaveBeenCalledWith("http://vp.isp.test/admin");
  });

  // সেটিং "Not set": যত সময়ই পার হোক স্টাফ লগইন থাকে এবং API-কে কিছু জানানো হয় না কি না যাচাই করি।
  it("Not set: stay logged in however long the app is unused, and report nothing", async () => {
    settingValue = 0;
    markSessionActive(Date.now() - 400 * 24 * 60 * MINUTE);
    render(<IdleLogout />);

    useApp();
    await settle();

    expect(adminLogoutMock).not.toHaveBeenCalled();
    expect(useFetchMock).not.toHaveBeenCalled();
  });

  // API সেশনটি আগেই বাতিল করে থাকলে (Unauthenticated) পেজ লগআউট হয়ে লগইন পেজে যায় কি না যাচাই করি।
  it("The API already ended the session: log out and open the staff login", async () => {
    useFetchMock.mockResolvedValue({ message: "Unauthenticated." });
    markSessionActive();
    render(<IdleLogout />);

    useApp();
    await settle();

    expect(window.location.assign).toHaveBeenCalledWith("http://vp.isp.test/admin");
  });

  // অল্প সময়ের মধ্যে বারবার ব্যবহারে API-তে একবারই জানানো হয়, আর অপেক্ষার পর শেষ ব্যবহারটিও জানানো হয় কি না যাচাই করি।
  it("Used many times in a short while: one report now, one more after the wait", async () => {
    markSessionActive();
    render(<IdleLogout />);

    useApp();
    vi.advanceTimersByTime(5_000);
    useApp();
    vi.advanceTimersByTime(5_000);
    useApp();
    await settle();
    expect(useFetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(useFetchMock).toHaveBeenCalledTimes(2);
  });

  // শেষ ব্যবহারের সময় জানা না থাকলে কাউকে লগআউট করা হয় না কি না যাচাই করি।
  it("Last use not known: never counted as over", () => {
    expect(sessionIdleExpired(null, 5)).toBe(false);
    expect(sessionIdleExpired(Date.now() - 6 * MINUTE, 5)).toBe(true);
    expect(sessionIdleExpired(Date.now() - 6 * MINUTE, 0)).toBe(false);
  });
});
