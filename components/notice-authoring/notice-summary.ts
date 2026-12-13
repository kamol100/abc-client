import type { TFunction } from "i18next";
import type { Language } from "@/lib/i18n/languages";
import { noticeDate } from "@/components/notices/notice-text";
import type { NoticeAuthorConfig, NoticeRow } from "@/components/notice-authoring/notice-authoring-type";

/** "All tenants", "3 chosen tenants", "Clients in 2 zones" … */
export function audienceSummary(row: NoticeRow, author: NoticeAuthorConfig, t: TFunction): string {
  const label = t(`notice_authoring.audience.${author.kind}.${row.audience}`);
  if (row.targets.length > 0) return `${label} · ${t("notice_authoring.summary.chosen", { count: row.targets.length })}`;
  return label;
}

/** "Banner + board + popup, must acknowledge". */
export function placementSummary(row: NoticeRow, t: TFunction): string {
  const places = [
    row.show_banner ? t("notice_authoring.summary.banner") : null,
    row.show_board ? t("notice_authoring.summary.board") : null,
    row.show_popup ? t("notice_authoring.summary.popup") : null,
  ].filter((place): place is string => place !== null);
  const text = places.join(" + ");
  return row.requires_ack ? `${text}, ${t("notice_authoring.summary.must_ack")}` : text;
}

/** "12 Dec → 14 Dec", "12 Dec → until ended", "Not set". */
export function windowSummary(row: NoticeRow, language: Language, t: TFunction): string {
  const start = noticeDate(row.starts_at, language);
  const end = noticeDate(row.ends_at, language);
  if (!start && !end) return t(row.status === "draft" ? "notice_authoring.summary.not_set" : "notice_authoring.summary.no_end");
  return `${start || t("notice_authoring.summary.now")} → ${end || t("notice_authoring.summary.no_end")}`;
}
