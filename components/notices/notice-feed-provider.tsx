"use client";

import { useFetch } from "@/app/actions";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { parseApiError } from "@/lib/helper/helper";
import {
  EMPTY_NOTICE_FEED,
  type NoticeAudienceKind,
  type NoticeFeed,
  type NoticeItem,
} from "@/components/notices/notice-types";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

export const NOTICES_QUERY_KEY = "notices";

const NOTICE_REFRESH_MS = 5 * 60 * 1000;

const PATHS: Record<NoticeAudienceKind, { feed: string; action: string }> = {
  staff: { feed: "notice-feed", action: "/notice-feed" },
  client: { feed: "client-notice-board", action: "/client-notice-board" },
};

export type NoticeAction = "seen" | "popup-shown" | "dismiss" | "acknowledge";

interface NoticeFeedContextValue {
  audience: NoticeAudienceKind;
  /** The feed the layout loaded on the server, so banners are in the first paint. */
  initialFeed: NoticeFeed | null;
  /** Notice keys whose detail dialog is open (one at a time). */
  openKey: string | null;
  setOpenKey: (key: string | null) => void;
}

const NoticeFeedContext = createContext<NoticeFeedContextValue | null>(null);

interface ProviderProps extends PropsWithChildren {
  audience: NoticeAudienceKind;
  initialFeed: NoticeFeed | null;
}

export function NoticeFeedProvider({ audience, initialFeed, children }: ProviderProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const value = useMemo(
    () => ({ audience, initialFeed, openKey, setOpenKey }),
    [audience, initialFeed, openKey],
  );

  return <NoticeFeedContext.Provider value={value}>{children}</NoticeFeedContext.Provider>;
}

/** Null outside the provider: notice pieces then render nothing (pages tested on their own). */
export function useNoticeContext(): NoticeFeedContextValue | null {
  return useContext(NoticeFeedContext);
}

function refreshInterval(): number | false {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  return NOTICE_REFRESH_MS;
}

/** The current feed: banners, board, popups, block flag, unread count. */
export function useNoticeFeed(): NoticeFeed {
  const context = useNoticeContext();
  const audience = context?.audience ?? "staff";
  const initialFeed = context?.initialFeed ?? null;
  // Mounted once: the initial data timestamp must not move on each render.
  const [loadedAt] = useState(() => Date.now());

  const query = useApiQuery<ApiResponse<NoticeFeed>>({
    queryKey: [NOTICES_QUERY_KEY, audience, "feed"],
    url: PATHS[audience].feed,
    pagination: false,
    enabled: context !== null,
    initialData: initialFeed ? { success: true, data: initialFeed } : undefined,
    initialDataUpdatedAt: loadedAt,
    staleTime: 60 * 1000,
    refetchInterval: refreshInterval,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  return query.data?.data ?? initialFeed ?? EMPTY_NOTICE_FEED;
}

/** Applies an action to one item in a cached feed, so the screen changes before the refetch. */
export function applyNoticeAction(feed: NoticeFeed, key: string, action: NoticeAction, by?: string): NoticeFeed {
  let unread = feed.unread;
  const items = feed.items.map((item): NoticeItem => {
    if (item.key !== key) return item;
    const next: NoticeItem = { ...item };
    if (!next.seen) {
      next.seen = true;
      unread = Math.max(0, unread - 1);
    }
    if (action === "popup-shown") next.popup_due = false;
    if (action === "dismiss" && next.dismissible) {
      next.dismissed = true;
      next.popup_due = false;
    }
    if (action === "acknowledge" && next.requires_ack) {
      next.acknowledged = { by: by ?? "", at: new Date().toISOString() };
      next.needs_ack = false;
      next.popup_due = false;
    }
    return next;
  });
  const block = items.find((item) => item.blocks_dashboard && !(item.requires_ack && item.acknowledged !== null)) ?? null;

  return { items, block, unread };
}

export function invalidateNotices(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: [NOTICES_QUERY_KEY] });
}

async function postNoticeAction(url: string, data?: Record<string, unknown>): Promise<void> {
  const result = await useFetch({ url, method: "POST", data: data ?? {} });
  if (!result?.success) {
    throw new Error(parseApiError(result) || "Request failed");
  }
}

/** Seen, popup shown, dismiss, acknowledge and read all, with the cached feed updated at once. */
export function useNoticeActions() {
  const context = useNoticeContext();
  const audience = context?.audience ?? "staff";
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const feedKey = [NOTICES_QUERY_KEY, audience, "feed"];

  const mutation = useMutation({
    mutationFn: ({ url, data }: { url: string; data?: Record<string, unknown> }) => postNoticeAction(url, data),
    onSettled: () => {
      void invalidateNotices(queryClient);
    },
    onError: () => {
      toast.error(t("notices.errors.action_failed"));
    },
  });

  const act = useCallback(
    (action: NoticeAction, key: string) => {
      queryClient.setQueryData<ApiResponse<NoticeFeed>>(feedKey, (current) =>
        current?.data ? { ...current, data: applyNoticeAction(current.data, key, action) } : current,
      );
      mutation.mutate({ url: `${PATHS[audience].action}/${action}`, data: { key } });
    },
    // feedKey is rebuilt from audience on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [audience, mutation.mutate, queryClient],
  );

  const readAll = useCallback(() => {
    mutation.mutate({ url: `${PATHS[audience].action}/read-all` });
  }, [audience, mutation]);

  return { act, readAll, isPending: mutation.isPending };
}
