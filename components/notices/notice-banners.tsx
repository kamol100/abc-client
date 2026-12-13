"use client";

import MyButton from "@/components/my-button";
import { useLanguage } from "@/hooks/use-language";
import { NoticeCta } from "@/components/notices/notice-cta";
import { NoticeMarquee } from "@/components/notices/notice-marquee";
import { localized, NOTICE_BANNER_ACTION, NOTICE_BANNER_TONE } from "@/components/notices/notice-text";
import type { NoticeItem } from "@/components/notices/notice-types";
import type { NoticeAction } from "@/components/notices/notice-feed-provider";
import { cn } from "@/lib/utils";
import { Eye } from "lucide-react";
import { useTranslation } from "react-i18next";

interface NoticeBannersProps {
  items: NoticeItem[];
  onOpen: (key: string) => void;
  onAction: (action: NoticeAction, key: string) => void;
  className?: string;
}

/** Banners still to show: asked for, and not closed by this viewer. */
export function bannerItems(items: NoticeItem[]): NoticeItem[] {
  return items.filter((item) => item.show_banner && !item.dismissed);
}

/**
 * One fixed-height line per banner notice. The feed comes with the page, so the banners are in
 * the first paint and the page below does not move. Long text scrolls only on notices with
 * "Scroll long text"; the others are cut off with "…", and the eye button opens the full text.
 */
export function NoticeBanners({ items, onOpen, onAction, className }: NoticeBannersProps) {
  const visible = bannerItems(items);
  if (visible.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-2", className)} data-testid="notice-banners" data-page-strip>
      {visible.map((item) => (
        <NoticeBanner key={item.key} item={item} onOpen={onOpen} onAction={onAction} />
      ))}
    </div>
  );
}

function NoticeBanner({
  item,
  onOpen,
  onAction,
}: {
  item: NoticeItem;
  onOpen: (key: string) => void;
  onAction: (action: NoticeAction, key: string) => void;
}) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const title = localized(item.title, language);
  const body = localized(item.body, language);
  const text = body ? `${title}. ${body}` : title;
  const action = NOTICE_BANNER_ACTION[item.severity] ?? NOTICE_BANNER_ACTION.info;

  return (
    <div
      role={item.severity === "critical" ? "alert" : "status"}
      data-notice-key={item.key}
      className={cn(
        "group/notice flex h-10 items-center gap-2 rounded-md border px-3 text-sm",
        NOTICE_BANNER_TONE[item.severity] ?? NOTICE_BANNER_TONE.info,
      )}
    >
      <NoticeMarquee text={text} scroll={item.scroll_long_text}>
        <span className="font-semibold">{title}</span>
        {body ? <span>{`. ${body}`}</span> : null}
      </NoticeMarquee>
      <div className="flex shrink-0 items-center gap-1">
        {item.cta ? (
          <NoticeCta
            cta={item.cta}
            variant="ghost"
            size="sm"
            className={cn("hidden h-7 px-2 underline-offset-2 hover:underline sm:inline-flex", action)}
          />
        ) : null}
        <MyButton
          type="button"
          icon={false}
          variant="ghost"
          size="icon"
          tooltip={t("notices.actions.read_more")}
          aria-label={t("notices.actions.read_more")}
          className={cn("h-7 w-7", action)}
          onClick={() => onOpen(item.key)}
        >
          <Eye aria-hidden />
        </MyButton>
        {item.dismissible && !item.needs_ack ? (
          <MyButton
            action="cancel"
            type="button"
            variant="ghost"
            size="icon"
            tooltip={t("notices.actions.dismiss")}
            aria-label={t("notices.actions.dismiss")}
            className={cn("h-7 w-7", action)}
            onClick={() => onAction("dismiss", item.key)}
          />
        ) : null}
      </div>
    </div>
  );
}
