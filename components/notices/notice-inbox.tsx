"use client";

import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { useLanguage } from "@/hooks/use-language";
import { NoticeCta } from "@/components/notices/notice-cta";
import { NoticeDialog } from "@/components/notices/notice-dialog";
import { NOTICES_QUERY_KEY, useNoticeActions } from "@/components/notices/notice-feed-provider";
import { NoticeMark } from "@/components/notices/notice-mark";
import { NoticeMeta } from "@/components/notices/notice-meta";
import { localized, noticeSourceKey } from "@/components/notices/notice-text";
import type { NoticeInbox as NoticeInboxData, NoticeInboxFilter, NoticeItem } from "@/components/notices/notice-types";
import { cn } from "@/lib/utils";
import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export const NOTICE_INBOX_FILTERS: NoticeInboxFilter[] = ["all", "unread", "action", "subscription", "ended"];

const SKELETON_ROWS = 4;

/** Every notice the signed-in staff member has received, newest first, ended ones last. */
export function NoticeInbox() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<NoticeInboxFilter>("all");
  const [selected, setSelected] = useState<NoticeItem | null>(null);
  const { act, readAll, isPending } = useNoticeActions();

  const query = useApiQuery<ApiResponse<NoticeInboxData>>({
    queryKey: [NOTICES_QUERY_KEY, "staff", "history"],
    url: "notice-feed/history",
    params: { filter },
    pagination: false,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
  });
  const items = query.data?.data?.items ?? [];
  const counts = query.data?.data?.counts;

  const openItem = (item: NoticeItem) => {
    setSelected(item);
    if (!item.seen) act("seen", item.key);
  };

  return (
    <div className="flex flex-col gap-4" data-testid="notice-inbox">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">{t("notices.inbox.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("notices.inbox.description")}</p>
        </div>
        <MyButton
          icon={false}
          variant="outline"
          title="notices.actions.mark_all_read"
          onClick={readAll}
          disabled={isPending || (counts?.unread ?? 0) === 0}
          data-testid="notice-mark-all"
        />
      </div>

      <div role="tablist" aria-label={t("notices.inbox.filters")} className="flex flex-wrap gap-2">
        {NOTICE_INBOX_FILTERS.map((key) => {
          const active = key === filter;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`notice-filter-${key}`}
              onClick={() => setFilter(key)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors",
                active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
              )}
            >
              {t(`notices.inbox.filter.${key}`)}
              {/* Fixed slot, so a count arriving does not widen the chip by surprise. */}
              <span className="min-w-4 text-center tabular-nums opacity-80">{counts ? counts[key] : "·"}</span>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-lg border bg-card text-card-foreground">
        {query.isLoading ? (
          <ul aria-busy="true" className="divide-y">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <li key={index} className="flex gap-3 px-4 py-4">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </li>
            ))}
          </ul>
        ) : query.isError ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center text-sm text-muted-foreground">
            <p>{t("notices.errors.load_failed")}</p>
            <MyButton icon={false} variant="outline" title="notices.actions.retry" onClick={() => void query.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("notices.inbox.empty")}</p>
        ) : (
          <ul className="divide-y">
            {items.map((item) => (
              <NoticeInboxRow key={item.key} item={item} onOpen={openItem} onAcknowledge={(key) => act("acknowledge", key)} />
            ))}
          </ul>
        )}
      </div>

      <NoticeDialog
        item={selected}
        onClose={() => setSelected(null)}
        onAction={(action, key) => act(action, key)}
      />
    </div>
  );
}

function NoticeInboxRow({
  item,
  onOpen,
  onAcknowledge,
}: {
  item: NoticeItem;
  onOpen: (item: NoticeItem) => void;
  onAcknowledge: (key: string) => void;
}) {
  const { t } = useTranslation();
  const { language } = useLanguage();

  return (
    <li
      data-testid="notice-inbox-row"
      className={cn("flex flex-wrap items-start gap-3 px-4 py-4 sm:flex-nowrap", !item.seen && "bg-primary/5")}
    >
      <NoticeMark severity={item.severity} />
      <button type="button" onClick={() => onOpen(item)} className="flex min-w-0 flex-1 flex-col gap-1 text-left">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{localized(item.title, language)}</span>
          {!item.seen ? <span className="size-2 rounded-full bg-primary" aria-label={t("notices.unread")} /> : null}
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {item.needs_ack ? t("notices.tag.action") : t(noticeSourceKey(item))}
          </span>
        </span>
        <span className="line-clamp-2 text-sm text-foreground/80">{localized(item.body, language)}</span>
        <NoticeMeta item={item} showSource={false} />
      </button>
      {item.needs_ack || item.cta ? (
        <div className="flex w-full shrink-0 flex-wrap gap-2 pl-11 sm:w-auto sm:self-center sm:pl-0">
          {item.needs_ack ? (
            <MyButton
              icon={false}
              variant="default"
              title="notices.actions.acknowledge"
              onClick={() => onAcknowledge(item.key)}
            />
          ) : null}
          {item.cta && !item.ended ? <NoticeCta cta={item.cta} /> : null}
        </div>
      ) : null}
    </li>
  );
}
