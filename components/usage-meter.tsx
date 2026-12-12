"use client";

import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export type UsageTone = "normal" | "warning" | "danger";

type Props = {
  /** Translation key of what is counted, e.g. "Clients". */
  label: string;
  used: number;
  /** Null or undefined: no limit. The bar is then left empty and the text says so. */
  limit?: number | null;
  /** Percent at which the bar turns amber, and red. */
  warnAt?: number;
  dangerAt?: number;
  /** A line under the bar, already translated (e.g. "Next slab: up to 1,000 at ৳1,500"). */
  hint?: string;
  className?: string;
};

/** Percent used, whole, 0 to 100 (over the limit stays at 100). Null without a limit. */
export function usagePercent(used: number, limit?: number | null): number | null {
  if (limit === null || limit === undefined || limit <= 0) return null;

  return Math.min(100, Math.max(0, Math.floor((used * 100) / limit)));
}

export function usageTone(percent: number | null, warnAt = 80, dangerAt = 95): UsageTone {
  if (percent === null) return "normal";
  if (percent >= dangerAt) return "danger";
  if (percent >= warnAt) return "warning";

  return "normal";
}

const BAR_TONE: Record<UsageTone, string> = {
  normal: "bg-primary",
  warning: "bg-warning",
  danger: "bg-destructive",
};

/**
 * How much of a limit is used: "462 of 500 · 92%" with a bar that turns amber and red near the
 * limit. Used for the subscription's client limit; reusable for SMS balance and other limits.
 * It always draws the same height, with or without a limit, so nothing shifts when data loads.
 */
export default function UsageMeter({ label, used, limit, warnAt = 80, dangerAt = 95, hint, className }: Props) {
  const { t } = useTranslation();
  const percent = usagePercent(used, limit);
  const tone = usageTone(percent, warnAt, dangerAt);
  const hasLimit = percent !== null;

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{t(label)}</span>
        <span className="tabular-nums text-muted-foreground">
          {hasLimit
            ? t("usage_meter.of_limit", {
                used: used.toLocaleString(),
                limit: (limit ?? 0).toLocaleString(),
                percent,
              })
            : t("usage_meter.no_limit", { used: used.toLocaleString() })}
        </span>
      </div>
      <div
        role="meter"
        aria-label={t(label)}
        aria-valuemin={0}
        aria-valuemax={hasLimit ? limit ?? 0 : used}
        aria-valuenow={used}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          data-tone={tone}
          className={cn(
            "h-full w-full origin-left rounded-full transition-transform duration-300 motion-reduce:transition-none",
            BAR_TONE[tone],
          )}
          // The share is data, so it cannot be a Tailwind class (as on the fund statement bars).
          // A transform, not a width, so the change animates without layout work.
          style={{ transform: `scaleX(${(percent ?? 0) / 100})` }}
        />
      </div>
      <p className="min-h-4 text-xs text-muted-foreground">{hint ?? ""}</p>
    </div>
  );
}
