"use client";

import Link from "next/link";
import { useLanguage } from "@/hooks/use-language";
import { useNoticeContext, useNoticeFeed } from "@/components/notices/notice-feed-provider";
import { useOpenNotice } from "@/components/notices/notice-host";
import { NoticeMark } from "@/components/notices/notice-mark";
import { NoticeMeta } from "@/components/notices/notice-meta";
import { NOTICE_INBOX_PATH } from "@/components/notices/notice-header-button";
import { localized } from "@/components/notices/notice-text";
import type { NoticeItem } from "@/components/notices/notice-types";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

/** How many notices the card lists; the inbox has the rest. */
export const NOTICE_BOARD_LIMIT = 4;

/** Board notices, pinned first, newest first inside each group. */
export function boardItems(items: NoticeItem[]): NoticeItem[] {
  return items
    .filter((item) => item.show_board)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => Number(b.item.pinned) - Number(a.item.pinned) || a.index - b.index)
    .map(({ item }) => item);
}

interface NoticeBoardCardProps {
  /** Card heading, a translation key. */
  titleKey?: string;
  titleValues?: Record<string, string>;
  /** Staff have an inbox page; clients do not. */
  showViewAll?: boolean;
  /** Clients see who sent it in the heading, so the rows leave it out. */
  showSource?: boolean;
  className?: string;
}

/**
 * The notice board on the dashboard (staff) and on the client portal home. It renders nothing
 * when there is no board notice. The feed comes with the page, so it is there in the first paint.
 */
export function NoticeBoardCard({
  titleKey = "notices.board.title",
  titleValues,
  showViewAll = true,
  showSource = true,
  className,
}: NoticeBoardCardProps) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const context = useNoticeContext();
  const feed = useNoticeFeed();
  const open = useOpenNotice();
  const items = boardItems(feed.items);
  if (!context || items.length === 0) return null;

  return (
    <section
      aria-labelledby="notice-board-title"
      data-testid="notice-board-card"
      // shrink-0: in a fixed-height page column an overflow-hidden card would otherwise collapse.
      className={cn("shrink-0 overflow-hidden rounded-lg border bg-card text-card-foreground", className)}
    >
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <h2 id="notice-board-title" className="text-sm font-semibold">
          {t(titleKey, titleValues)}
        </h2>
        {showViewAll ? (
          <Link href={NOTICE_INBOX_PATH} className="text-sm font-medium text-primary hover:underline">
            {t("notices.board.view_all")}
          </Link>
        ) : null}
      </div>
      <ul className="divide-y">
        {items.slice(0, NOTICE_BOARD_LIMIT).map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => open(item.key)}
              className="flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
            >
              <NoticeMark severity={item.severity} className="size-7" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold">{localized(item.title, language)}</span>
                  {!item.seen ? (
                    <span className="size-2 shrink-0 rounded-full bg-primary" aria-label={t("notices.unread")} />
                  ) : null}
                </span>
                <span className="line-clamp-2 text-sm text-muted-foreground">{localized(item.body, language)}</span>
                <NoticeMeta item={item} showSource={showSource} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
