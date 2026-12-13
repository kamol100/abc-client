"use client";

import { NoticeBanners } from "@/components/notices/notice-banners";
import { NoticeGate } from "@/components/notices/notice-block";
import { NoticeDialog } from "@/components/notices/notice-dialog";
import {
  useNoticeActions,
  useNoticeContext,
  useNoticeFeed,
  type NoticeAction,
} from "@/components/notices/notice-feed-provider";
import { useCallback, useEffect, useState, type ReactNode } from "react";

/**
 * Everything a page shows from the notice feed: the banners above the page, the full page lock,
 * popups, and the notice dialog that the board, the banners and the inbox open.
 */
export function NoticeHost({ children }: { children: ReactNode }) {
  const context = useNoticeContext();
  const feed = useNoticeFeed();
  const { act } = useNoticeActions();
  const open = useOpenNotice();
  const openKey = context?.openKey ?? null;
  const setOpenKey = context?.setOpenKey;
  const openItem = openKey ? (feed.items.find((item) => item.key === openKey) ?? null) : null;

  // A popup opens by itself, one at a time, never over the full page lock. Each pops up once per
  // page load: "every login" and a must-acknowledge notice stay due on the server, and must not
  // open again the moment they are closed.
  const [popped, setPopped] = useState<string[]>([]);
  const popup = feed.block
    ? null
    : (feed.items.find((item) => item.popup_due && !item.dismissed && !popped.includes(item.key)) ?? null);
  useEffect(() => {
    if (!popup || openKey !== null || !setOpenKey) return;
    setPopped((keys) => [...keys, popup.key]);
    setOpenKey(popup.key);
    act("popup-shown", popup.key);
  }, [popup, openKey, setOpenKey, act]);

  const onAction = useCallback((action: NoticeAction, key: string) => act(action, key), [act]);

  if (!context) return <>{children}</>;

  return (
    <>
      <NoticeBanners items={feed.items} onOpen={open} onAction={onAction} className="mb-4" />
      <NoticeGate block={feed.block} onAction={onAction}>
        {children}
      </NoticeGate>
      <NoticeDialog item={openItem} onClose={() => setOpenKey?.(null)} onAction={onAction} />
    </>
  );
}

/** Opens a notice in the shared dialog and marks it seen (board card, inbox). */
export function useOpenNotice() {
  const context = useNoticeContext();
  const feed = useNoticeFeed();
  const { act } = useNoticeActions();
  const setOpenKey = context?.setOpenKey;

  return useCallback(
    (key: string) => {
      setOpenKey?.(key);
      const item = feed.items.find((entry) => entry.key === key);
      if (item && !item.seen) act("seen", key);
    },
    [act, feed.items, setOpenKey],
  );
}
