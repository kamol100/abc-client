"use client";

import Card from "@/components/card";
import { useLanguage } from "@/hooks/use-language";
import { NoticeBanners } from "@/components/notices/notice-banners";
import { NoticeImage } from "@/components/notices/notice-image";
import { NoticeMark } from "@/components/notices/notice-mark";
import { localized } from "@/components/notices/notice-text";
import type { NoticeItem, NoticeSeverity } from "@/components/notices/notice-types";
import type { NoticeAuthorConfig } from "@/components/notice-authoring/notice-authoring-type";
import { NOTICE_SEVERITIES } from "@/components/notice-authoring/notice-authoring-type";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** The notice as the form stands, shaped like a feed item so the real banner draws it. */
export function previewItem(values: Record<string, unknown>, author: NoticeAuthorConfig): NoticeItem {
  const severity = NOTICE_SEVERITIES.includes(values.severity as NoticeSeverity) ? (values.severity as NoticeSeverity) : "info";
  const titleEn = text(values.title_en);
  const bodyEn = text(values.body_en);
  const ctaUrl = text(values.cta_url);
  const ctaEn = text(values.cta_label_en);

  return {
    key: "preview",
    kind: "notice",
    rule: null,
    id: null,
    from: author.kind,
    title: { en: titleEn, bn: text(values.title_bn) || titleEn },
    body: { en: bodyEn, bn: text(values.body_bn) || bodyEn },
    severity,
    show_banner: true,
    show_board: true,
    show_popup: false,
    popup_frequency: "once",
    dismissible: values.dismissible === true,
    requires_ack: false,
    blocks_dashboard: false,
    pinned: false,
    scroll_long_text: values.scroll_long_text === true,
    cta: ctaUrl && ctaEn ? { label: { en: ctaEn, bn: text(values.cta_label_bn) || ctaEn }, url: ctaUrl } : null,
    image: text(values.image) || null,
    starts_at: null,
    ends_at: null,
    seen: true,
    dismissed: false,
    acknowledged: null,
    needs_ack: false,
    popup_due: false,
  };
}

/** Banner and board card as they will look, in the language the viewer uses now. */
export function NoticeLivePreview({ author }: { author: NoticeAuthorConfig }) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const values = useWatch() as Record<string, unknown>;
  const item = previewItem(values, author);
  const empty = !item.title.en && !item.body.en;

  return (
    <div className="flex flex-col gap-3" data-testid="notice-live-preview">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("notice_authoring.preview.title")}</div>
      {empty ? (
        <Card className="p-4 text-sm text-muted-foreground">{t("notice_authoring.preview.empty")}</Card>
      ) : (
        <>
          {values.show_banner === true ? (
            <Card className="flex flex-col gap-2 p-3">
              <div className="text-xs text-muted-foreground">{t("notice_authoring.preview.banner")}</div>
              {/* The real banner; its buttons do nothing here. */}
              <NoticeBanners items={[item]} onOpen={() => undefined} onAction={() => undefined} />
            </Card>
          ) : null}
          {values.show_board === true ? (
            <Card className="flex flex-col gap-2 p-3">
              <div className="text-xs text-muted-foreground">{t("notice_authoring.preview.board")}</div>
              <div className="flex gap-3 rounded-md border p-3">
                <NoticeMark severity={item.severity} className="size-7" />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-semibold">{localized(item.title, language)}</span>
                  <span className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{localized(item.body, language)}</span>
                </div>
              </div>
            </Card>
          ) : null}
          {item.image ? (
            <Card className="flex flex-col gap-2 p-3">
              <div className="text-xs text-muted-foreground">{t("notice_authoring.preview.image")}</div>
              <NoticeImage src={item.image} alt={localized(item.title, language)} />
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
