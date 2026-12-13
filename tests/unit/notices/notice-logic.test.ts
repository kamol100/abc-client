import { describe, expect, it, vi } from "vitest";
import { applyNoticeAction } from "@/components/notices/notice-feed-provider";
import { boardItems } from "@/components/notices/notice-board-card";
import { bannerItems } from "@/components/notices/notice-banners";
import { isOpenWhileBlocked } from "@/components/notices/notice-block";
import { apiWallClock, isExternalUrl, localized, noticeDate, noticeSourceKey } from "@/components/notices/notice-text";
import { isNoticeFeed } from "@/components/notices/notice-types";
import { noticeFeed, noticeItem } from "./notice-fixtures";

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe("notice feed logic", () => {
  // কোনো কাজ (দেখা, সরানো, নিশ্চিত) করলে ক্যাশের ফিড সঙ্গে সঙ্গে বদলায় আর অপঠিত সংখ্যা কমে কিনা যাচাই করি।
  it("Notice feed: marks a notice seen and lowers the unread count on any action", () => {
    const feed = noticeFeed([noticeItem({ key: "n:a" }), noticeItem({ key: "n:b" })]);

    const next = applyNoticeAction(feed, "n:a", "seen");

    expect(next.unread).toBe(1);
    expect(next.items[0]?.seen).toBe(true);
    expect(next.items[1]?.seen).toBe(false);
    expect(applyNoticeAction(next, "n:a", "seen").unread).toBe(1);
  });

  // সরানো যায় এমন নোটিশই শুধু সরে, আর সরালে পপআপও আর আসে না কিনা যাচাই করি।
  it("Notice feed: dismisses only a dismissible notice and stops its popup", () => {
    const feed = noticeFeed([
      noticeItem({ key: "n:a", show_popup: true, popup_due: true }),
      noticeItem({ key: "n:b", dismissible: false }),
    ]);

    const next = applyNoticeAction(applyNoticeAction(feed, "n:a", "dismiss"), "n:b", "dismiss");

    expect(next.items[0]).toMatchObject({ dismissed: true, popup_due: false });
    expect(next.items[1]?.dismissed).toBe(false);
  });

  // "আমি বুঝেছি" দিলে নোটিশ নিশ্চিত হয় আর পুরো পাতার লক খুলে যায় কিনা যাচাই করি।
  it("Notice feed: acknowledging lifts the full page lock of a must-acknowledge notice", () => {
    const lock = noticeItem({ key: "n:lock", blocks_dashboard: true, requires_ack: true, needs_ack: true });
    const feed = noticeFeed([lock], lock);

    const next = applyNoticeAction(feed, "n:lock", "acknowledge");

    expect(next.block).toBeNull();
    expect(next.items[0]).toMatchObject({ needs_ack: false, popup_due: false });
    expect(next.items[0]?.acknowledged).not.toBeNull();
  });

  // নিশ্চিত করার দরকার নেই এমন লক নোটিশ "আমি বুঝেছি" দিলেও লক থাকে কিনা যাচাই করি।
  it("Notice feed: keeps the lock of a notice that is not a must-acknowledge one", () => {
    const lock = noticeItem({ key: "r:expired:1:0", kind: "rule", blocks_dashboard: true });
    const next = applyNoticeAction(noticeFeed([lock], lock), lock.key, "acknowledge");

    expect(next.block?.key).toBe(lock.key);
  });

  // বোর্ডে শুধু বোর্ডের নোটিশ, পিন করা আগে আর বাকিরা আগের ক্রমে থাকে কিনা যাচাই করি।
  it("Notice board: lists board notices only, pinned first, keeping the feed order", () => {
    const items = [
      noticeItem({ key: "a" }),
      noticeItem({ key: "b", show_board: false }),
      noticeItem({ key: "c", pinned: true }),
      noticeItem({ key: "d" }),
    ];

    expect(boardItems(items).map((item) => item.key)).toEqual(["c", "a", "d"]);
  });

  // ব্যানারে শুধু ব্যানার চাওয়া আর না-সরানো নোটিশ আসে কিনা যাচাই করি।
  it("Notice banners: show banner notices that this viewer has not closed", () => {
    const items = [
      noticeItem({ key: "a", show_banner: true }),
      noticeItem({ key: "b", show_banner: true, dismissed: true }),
      noticeItem({ key: "c" }),
    ];

    expect(bannerItems(items).map((item) => item.key)).toEqual(["a"]);
  });

  // লক থাকা অবস্থায় শুধু পেমেন্ট পাতা আর নোটিশের নিজের লিংক খোলা থাকে কিনা যাচাই করি।
  it("Notice lock: leaves only the pay page and the notice's own link open", () => {
    const lock = noticeItem({ blocks_dashboard: true, cta: { label: { en: "Pay", bn: "পে" }, url: "/my-bills?tab=due" } });

    expect(isOpenWhileBlocked("/subscription", lock)).toBe(true);
    expect(isOpenWhileBlocked("/subscription/plans", lock)).toBe(true);
    expect(isOpenWhileBlocked("/my-bills", lock)).toBe(true);
    expect(isOpenWhileBlocked("/dashboard", lock)).toBe(false);
    expect(isOpenWhileBlocked("/subscriptions-old", lock)).toBe(false);
    expect(isOpenWhileBlocked(null, lock)).toBe(false);

    const external = noticeItem({ cta: { label: { en: "Docs", bn: "ডক" }, url: "https://example.com/x" } });
    expect(isOpenWhileBlocked("/x", external)).toBe(false);
  });

  // ভাষা অনুযায়ী লেখা, তারিখ ও প্রেরকের নাম ঠিক আসে কিনা যাচাই করি।
  it("Notice text: picks the viewer's language, a short date and the sender label", () => {
    const item = noticeItem();

    expect(localized(item.title, "en")).toBe("Maintenance tonight");
    expect(localized(item.title, "bn")).toBe("আজ রাতে রক্ষণাবেক্ষণ");
    expect(localized({ en: "Only English", bn: "" }, "bn")).toBe("Only English");
    expect(noticeDate("2026-12-11T10:00:00Z", "en")).toBe("11 Dec");
    expect(noticeDate("not a date", "en")).toBe("");
    expect(noticeSourceKey(item)).toBe("notices.source.platform");
    expect(noticeSourceKey({ kind: "rule", from: "platform" })).toBe("notices.source.automatic");
    expect(isExternalUrl("https://a.example")).toBe(true);
    expect(isExternalUrl("/subscription")).toBe(false);
  });

  // সার্ভার থেকে আসা ফিডের গঠন ঠিক না হলে তা বাদ পড়ে কিনা যাচাই করি।
  it("Notice feed: accepts only a well-formed feed from the server", () => {
    expect(isNoticeFeed({ items: [], block: null, unread: 0 })).toBe(true);
    expect(isNoticeFeed({ items: "x", unread: 0 })).toBe(false);
    expect(isNoticeFeed(null)).toBe(false);
  });

  // API-র তারিখ-সময় API-র নিজের সময় অঞ্চলেই পড়া হয়, ব্রাউজার বা সার্ভারের অঞ্চলে বদলায় না কিনা যাচাই করি।
  it("Notice dates: read the day and time the API wrote, whatever time zone this machine is in", () => {
    // Midnight in Dhaka is still the day before in UTC; the notice starts on the 13th all the same.
    expect(noticeDate("2026-12-13T00:00:00+06:00", "en")).toBe("13 Dec");
    expect(apiWallClock("2026-12-13T00:30:00+06:00")?.time).toBe("00:30");
    expect(apiWallClock("2026-12-13T23:59:00+06:00")?.day.getDate()).toBe(13);
    expect(apiWallClock(null)).toBeNull();
    expect(apiWallClock("soon")).toBeNull();
  });
});
