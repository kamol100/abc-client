/**
 * One notice as the API gives it to the signed-in viewer (`/notice-feed` for staff,
 * `/client-notice-board` for a client). A written notice and an automatic subscription
 * notice have the same shape; `kind` tells them apart.
 */
export type NoticeSeverity = "info" | "warning" | "critical" | "success";

export type NoticeAuthor = "platform" | "company" | "reseller";

export interface NoticeLocalized {
  en: string;
  bn: string;
}

export interface NoticeItem {
  /** `n:{uuid}` for a written notice, `r:{rule}:{subscription}:{stage}` for an automatic one. */
  key: string;
  kind: "notice" | "rule";
  rule: string | null;
  id: string | null;
  from: NoticeAuthor;
  title: NoticeLocalized;
  body: NoticeLocalized;
  severity: NoticeSeverity;
  show_banner: boolean;
  show_board: boolean;
  show_popup: boolean;
  popup_frequency: "once" | "daily" | "every_login";
  dismissible: boolean;
  requires_ack: boolean;
  blocks_dashboard: boolean;
  pinned: boolean;
  scroll_long_text: boolean;
  cta: { label: NoticeLocalized; url: string } | null;
  /** Path of the notice's picture on the API host (shown with `NoticeImage`), or none. */
  image?: string | null;
  starts_at: string | null;
  ends_at: string | null;
  seen: boolean;
  dismissed: boolean;
  /** Who in the account acknowledged it, and when (staff only). */
  acknowledged: { by: string; at: string } | null;
  needs_ack: boolean;
  popup_due: boolean;
  /** Inbox only: the notice is over. */
  ended?: boolean;
}

export interface NoticeFeed {
  items: NoticeItem[];
  /** The notice that locks the dashboard now (staff only), or null. */
  block: NoticeItem | null;
  unread: number;
}

export type NoticeInboxFilter = "all" | "unread" | "action" | "subscription" | "ended";

export interface NoticeInbox {
  items: NoticeItem[];
  counts: Record<NoticeInboxFilter, number>;
}

/** Staff (dashboard) or client (portal): picks the API paths. */
export type NoticeAudienceKind = "staff" | "client";

export const EMPTY_NOTICE_FEED: NoticeFeed = { items: [], block: null, unread: 0 };

export function isNoticeFeed(value: unknown): value is NoticeFeed {
  if (!value || typeof value !== "object") return false;
  const feed = value as Partial<NoticeFeed>;
  return Array.isArray(feed.items) && typeof feed.unread === "number";
}
