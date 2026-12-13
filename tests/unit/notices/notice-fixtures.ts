import type { NoticeFeed, NoticeItem } from "@/components/notices/notice-types";

/** One notice as the feed gives it, with every display option off unless set. */
export function noticeItem(overrides: Partial<NoticeItem> = {}): NoticeItem {
  return {
    key: "n:one",
    kind: "notice",
    rule: null,
    id: "one",
    from: "platform",
    title: { en: "Maintenance tonight", bn: "আজ রাতে রক্ষণাবেক্ষণ" },
    body: { en: "Billing is offline 02:00-04:00.", bn: "বিলিং ০২:০০-০৪:০০ বন্ধ।" },
    severity: "warning",
    show_banner: false,
    show_board: true,
    show_popup: false,
    popup_frequency: "once",
    dismissible: true,
    requires_ack: false,
    blocks_dashboard: false,
    pinned: false,
    scroll_long_text: false,
    cta: null,
    starts_at: "2026-12-12T00:00:00+06:00",
    ends_at: null,
    seen: false,
    dismissed: false,
    acknowledged: null,
    needs_ack: false,
    popup_due: false,
    ...overrides,
  };
}

export function noticeFeed(items: NoticeItem[], block: NoticeItem | null = null): NoticeFeed {
  return { items, block, unread: items.filter((item) => !item.seen).length };
}
