"use client";

import MyButton from "@/components/my-button";
import { useNoticeContext, useNoticeFeed } from "@/components/notices/notice-feed-provider";
import { Megaphone } from "lucide-react";
import { useTranslation } from "react-i18next";

export const NOTICE_INBOX_PATH = "/notice-board";

/** Navbar link to the notice inbox with the unread count; every staff member has it. */
export function NoticeHeaderButton() {
  const { t } = useTranslation();
  const context = useNoticeContext();
  const { unread } = useNoticeFeed();
  if (!context) return null;

  const badge = unread > 99 ? "99+" : unread > 0 ? String(unread) : null;
  const label = badge ? t("notices.header.unread", { count: unread }) : t("notices.header.title");

  return (
    <MyButton
      icon={false}
      url={NOTICE_INBOX_PATH}
      variant="outline"
      size="icon"
      aria-label={label}
      tooltip={label}
      data-testid="notice-header-button"
      className="relative shrink-0"
    >
      <Megaphone className="size-4" aria-hidden />
      {badge ? (
        <span
          className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground"
          data-testid="notice-header-badge"
        >
          {badge}
        </span>
      ) : null}
    </MyButton>
  );
}
