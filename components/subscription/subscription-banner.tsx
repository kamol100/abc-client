"use client";

import MyButton from "@/components/my-button";
import { NoticeMarquee } from "@/components/notices/notice-marquee";
import { useProfile, useSubscription } from "@/context/app-provider";
import { cn } from "@/lib/utils";
import type { SubscriptionSummary } from "@/types/app";
import { Eye } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

const DISMISS_STORAGE_KEY = "subscription-banner-dismissed";

/** Grace and expired alerts are automatic notices now (notice board); this banner keeps the limit warning. */
type AlertKind = "limit";

interface BannerCopy {
  kind: AlertKind;
  key: string;
  values: Record<string, string | number>;
}

function calendarDay(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function dismissalKey(companyId: string, kind: AlertKind): string {
  return `${companyId}:${kind}`;
}

function isDismissalRecord(value: unknown): value is Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  return Object.values(value).every((entry) => typeof entry === "string");
}

/** The saved dismissals as stored, or null (also on the server, where there is no storage). */
function storedDismissals(): string | null {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage.getItem(DISMISS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseDismissals(raw: string | null): Record<string, string> {
  if (!raw) return {};

  try {
    const parsed: unknown = JSON.parse(raw);
    return isDismissalRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

const dismissalListeners = new Set<() => void>();

function subscribeToDismissals(listener: () => void): () => void {
  dismissalListeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    dismissalListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function writeDismissal(companyId: string, kind: AlertKind, day: string): void {
  if (typeof window === "undefined") return;
  const next = parseDismissals(storedDismissals());
  next[dismissalKey(companyId, kind)] = day;
  window.localStorage.setItem(DISMISS_STORAGE_KEY, JSON.stringify(next));
  dismissalListeners.forEach((listener) => listener());
}

/**
 * Near the client limit with the automatic move off: new clients will be refused at the limit.
 * With the move on, the subscriber moves up by itself and the bell has told it.
 */
function limitCopy(subscription: SubscriptionSummary): BannerCopy | null {
  const percent = subscription.warned_percent ?? 0;
  const limit = subscription.slab?.max_clients ?? null;
  if (percent < 80 || limit === null || subscription.auto_next_slab !== false) return null;

  return {
    kind: "limit",
    key: "subscription.banner.limit",
    values: { percent, limit: limit.toLocaleString() },
  };
}

export default function SubscriptionBanner() {
  const { subscription } = useSubscription();
  const { profile } = useProfile();
  const { t } = useTranslation();
  const copy = subscription ? limitCopy(subscription) : null;
  const kind = copy?.kind ?? null;
  const companyId = profile.company?.uuid || "unknown";
  const day = subscription?.today || calendarDay("UTC");
  // Read while rendering, not in an effect: the banner is in the first paint when it is due, so
  // the page below it is not pushed down a moment later. The server has no storage and renders
  // it as not dismissed.
  const dismissals = useSyncExternalStore(subscribeToDismissals, storedDismissals, () => null);
  const hidden = kind !== null && parseDismissals(dismissals)[dismissalKey(companyId, kind)] === day;

  if (!copy || hidden) return null;

  const message = t(copy.key, copy.values);
  const actionClass = "text-warning-foreground hover:bg-warning-foreground/15 hover:text-warning-foreground";

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-10 items-center gap-2 rounded-md border border-warning-foreground/20 bg-warning px-3 text-sm text-warning-foreground"
    >
      <NoticeMarquee text={message} />
      <div className="flex shrink-0 items-center">
        <MyButton
          url="/subscription"
          variant="ghost"
          size="icon"
          tooltip="subscription.banner.view"
          aria-label={t("subscription.banner.view")}
          className={cn("h-7 w-7", actionClass)}
        >
          <Eye aria-hidden />
        </MyButton>
        <MyButton
          action="cancel"
          type="button"
          variant="ghost"
          size="icon"
          tooltip="subscription.banner.close"
          aria-label={t("subscription.banner.close")}
          className={cn("h-7 w-7", actionClass)}
          onClick={() => {
            writeDismissal(companyId, copy.kind, day);
          }}
        />
      </div>
    </div>
  );
}
