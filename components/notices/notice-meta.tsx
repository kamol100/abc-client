"use client";

import { useLanguage } from "@/hooks/use-language";
import { noticeDate, noticeSourceKey } from "@/components/notices/notice-text";
import type { NoticeItem } from "@/components/notices/notice-types";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

/** "From ISPTIK · 11 Dec · until 14 Dec · acknowledged by Kamol". */
export function NoticeMeta({ item, showSource = true, className }: { item: NoticeItem; showSource?: boolean; className?: string }) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const parts: string[] = [];

  if (showSource) parts.push(t(noticeSourceKey(item)));
  const start = noticeDate(item.starts_at, language);
  if (start) parts.push(start);
  const end = noticeDate(item.ends_at, language);
  if (end) parts.push(t(item.ended ? "notices.meta.ended_on" : "notices.meta.until", { date: end }));
  if (item.acknowledged) {
    parts.push(
      item.acknowledged.by
        ? t("notices.meta.acknowledged_by", { name: item.acknowledged.by })
        : t("notices.meta.acknowledged"),
    );
  }

  return <div className={cn("text-xs text-muted-foreground", className)}>{parts.join(" · ")}</div>;
}
