import { format } from "date-fns";
import { bn, enUS } from "date-fns/locale";
import type { Language } from "@/lib/i18n/languages";
import type { NoticeItem, NoticeLocalized, NoticeSeverity } from "@/components/notices/notice-types";

/** The text in the viewer's language; the API already falls back to English when Bangla is empty. */
export function localized(text: NoticeLocalized | null | undefined, language: Language): string {
  if (!text) return "";
  return (language === "bn" ? text.bn : text.en) || text.en || "";
}

/** "11 Dec" in the viewer's language, or "" for a missing or broken date. */
export function noticeDate(value: string | null | undefined, language: Language): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return format(date, "d MMM", { locale: language === "bn" ? bn : enUS });
}

/** Translation key for who sent it ("Automatic" for subscription notices). */
export function noticeSourceKey(item: Pick<NoticeItem, "kind" | "from">): string {
  if (item.kind === "rule") return "notices.source.automatic";
  return `notices.source.${item.from}`;
}

/** Banner colours: one solid theme token pair per severity. */
export const NOTICE_BANNER_TONE: Record<NoticeSeverity, string> = {
  critical: "border-destructive/40 bg-destructive text-destructive-foreground",
  warning: "border-warning-foreground/20 bg-warning text-warning-foreground",
  info: "border-info/40 bg-info text-info-foreground",
  success: "border-success/40 bg-success text-success-foreground",
};

/** Hover colour for the icon buttons on a banner, matching its text colour. */
export const NOTICE_BANNER_ACTION: Record<NoticeSeverity, string> = {
  critical: "text-destructive-foreground hover:bg-destructive-foreground/15 hover:text-destructive-foreground",
  warning: "text-warning-foreground hover:bg-warning-foreground/15 hover:text-warning-foreground",
  info: "text-info-foreground hover:bg-info-foreground/15 hover:text-info-foreground",
  success: "text-success-foreground hover:bg-success-foreground/15 hover:text-success-foreground",
};

/** The small round mark in lists and dialogs. */
export const NOTICE_MARK_TONE: Record<NoticeSeverity, string> = {
  critical: "border-destructive/30 bg-destructive/10 text-destructive",
  warning: "border-warning-foreground/20 bg-warning text-warning-foreground",
  info: "border-info/30 bg-info/10 text-info",
  success: "border-success/30 bg-success/10 text-success",
};

/** A link inside the app (`/subscription`) or outside it (`https://…`); the API allows nothing else. */
export function isExternalUrl(url: string): boolean {
  return /^https:\/\//i.test(url);
}
