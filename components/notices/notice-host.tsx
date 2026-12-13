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
import { bannerItems } from "@/components/notices/notice-banners";
import type { NoticeItem } from "@/components/notices/notice-types";
import { readNoticePopups, saveNoticePopups } from "@/lib/notices/popup-memory";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

/**
 * The banners of the page in view. A banner that arrives while the page is open (the feed is
 * asked again every few minutes) would push everything below it down, so it waits for the next
 * page. A banner the viewer closes leaves at once: that move is theirs.
 */
function usePageBanners(items: NoticeItem[]): NoticeItem[] {
  const pathname = usePathname();
  const banners = bannerItems(items);
  // The banners this page started with. Set again when the page changes (state adjusted while
  // rendering, so the new page's first paint already has its banners).
  const [page, setPage] = useState(() => ({ pathname, keys: banners.map((item) => item.key) }));
  if (page.pathname !== pathname) {
    setPage({ pathname, keys: banners.map((item) => item.key) });
  }

  return banners.filter((item) => page.keys.includes(item.key));
}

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
  // browser tab session: "every login" and a must-acknowledge notice stay due on the server, and
  // must not open again the moment they are closed, on the next page or after a reload. The list
  // is read after mount (null until then), so the server and the first paint agree.
  const [popped, setPopped] = useState<string[] | null>(null);
  useEffect(() => setPopped(readNoticePopups()), []);
  const popup =
    feed.block || popped === null
      ? null
      : (feed.items.find((item) => item.popup_due && !item.dismissed && !popped.includes(item.key)) ?? null);
  useEffect(() => {
    if (!popup || openKey !== null || !setOpenKey) return;
    setPopped((keys) => {
      const next = [...(keys ?? []), popup.key];
      saveNoticePopups(next);
      return next;
    });
    setOpenKey(popup.key);
    act("popup-shown", popup.key);
  }, [popup, openKey, setOpenKey, act]);

  const banners = usePageBanners(feed.items);

  const onAction = useCallback((action: NoticeAction, key: string) => act(action, key), [act]);

  if (!context) return <>{children}</>;

  return (
    <>
      <NoticeBanners items={banners} onOpen={open} onAction={onAction} className="mb-4" />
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
