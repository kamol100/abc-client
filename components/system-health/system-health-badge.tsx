"use client";

import { FC, useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";
import {
  checkTextKey,
  HEALTH_SUMMARY_KEY,
  healthTone,
  openCount,
  TONE_STYLE,
  type HealthSummary,
} from "@/components/system-health/system-health-model";
import { ToneIcon } from "@/components/system-health/system-health-tone";
import { cn } from "@/lib/utils";

/** The summary changes once a day (or on "Run now"), so it is read rarely. */
const SUMMARY_STALE_MS = 10 * 60 * 1000;

/**
 * Top-bar health badge: red flag for a critical problem, yellow for a warning, blue for a notice,
 * green when healthy. Opens the three most urgent problems and a link to the full page.
 */
export function SystemHealthBadge() {
  const { hasPermission } = usePermissions();
  if (!hasPermission("system-health.access")) return null;

  return <SystemHealthBadgeMenu />;
}

const SystemHealthBadgeMenu: FC = () => {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const { data } = useApiQuery<ApiResponse<HealthSummary>>({
    queryKey: [...HEALTH_SUMMARY_KEY],
    url: "system-health/summary",
    pagination: false,
    staleTime: SUMMARY_STALE_MS,
  });
  const summary = data?.data;
  const audience = summary?.audience ?? "company";
  const tone = healthTone(summary?.counts);
  const style = TONE_STYLE[tone];
  const Icon = style.icon;
  const count = openCount(summary?.counts);
  const label = summary
    ? count > 0
      ? t(`system_health.badge.${tone}`, { count: summary.counts[tone as "critical" | "warning" | "notice"] })
      : t("system_health.badge.healthy")
    : t("system_health.title");

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <MyButton
          icon={false}
          variant="outline"
          size="icon"
          aria-label={label}
          // Red flag: a critical problem or a warning fills the button with its colour.
          className={cn("relative shrink-0", summary && (tone === "critical" || tone === "warning") && cn(style.solid, "border-transparent"))}
          data-testid="health-badge"
          data-tone={summary ? tone : "loading"}
        >
          <Icon
            className={cn("size-4", !summary ? "text-muted-foreground" : tone === "notice" || tone === "healthy" ? style.text : undefined)}
            aria-hidden
          />
          {summary && count > 0 ? (
            <span
              className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-background bg-foreground px-1 text-[10px] font-medium text-background"
              data-testid="health-badge-count"
            >
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </MyButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0 sm:w-96">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <ToneIcon tone={tone} className="size-6" iconClassName="size-3.5" />
          <span className="text-sm font-medium">{label}</span>
        </div>
        {summary && summary.top.length > 0 ? (
          <ul className="divide-y">
            {summary.top.map((item) => {
              return (
                <li key={item.check} className="flex items-start gap-2 px-3 py-2 text-sm">
                  <ToneIcon tone={item.severity} className="mt-0.5 size-5" iconClassName="size-3" />
                  <span>{t(checkTextKey((key) => i18n.exists(key), item.check, "title", audience), item.params)}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-3 py-3 text-sm text-muted-foreground">{t("system_health.all_clear")}</p>
        )}
        <div className="border-t px-3 py-2">
          <Link
            href="/system-health"
            className="text-sm text-primary"
            onClick={() => setOpen(false)}
            data-testid="health-badge-open"
          >
            {t("system_health.open_page", { count })}
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
