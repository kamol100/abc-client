"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { DASHBOARD_CARD_ACCENTS, type DashboardCardAccent } from "@/components/dashboard/dashboard-constants";
import { DashboardAccentCard, DashboardCardIcon } from "@/components/dashboard/items/DashboardAccentCard";
import type { DashboardDeviceSummary } from "@/components/dashboard/dashboard-type";
import DisplayCount from "@/components/display-count";
import { formatDateTime } from "@/components/monitoring/monitoring-format";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/context/app-provider";
import { cn } from "@/lib/utils";

type Props = {
  data: DashboardDeviceSummary;
  isLoading: boolean;
  isError: boolean;
  accent?: DashboardCardAccent;
};

/** A count that is a problem when above 0 (red), a warning (amber), or plain context. */
type Tone = "danger" | "warning" | "plain";

type Row = {
  key: string;
  labelKey: string;
  value: number;
  tone: Tone;
  /** Dot colour, the same as the OLT grid view's signal legend. */
  dot?: string;
  href?: string;
  /** Route permission the link needs; without it the row is plain text. */
  permission?: string;
};

type Group = { key: string; titleKey: string; rows: Row[] };

// Same colours as the OLT grid view's signal legend (components/olt/olt-signal.ts).
const DOT = {
  good: "bg-emerald-600",
  near_limit: "bg-amber-400",
  low: "bg-red-500",
  too_strong: "bg-orange-600",
  down: "bg-violet-500",
  unknown: "bg-zinc-400 dark:bg-zinc-500",
} as const;

/**
 * The card sits straight in the dashboard's page column, which the page container makes a fixed-height flex
 * column: without shrink-0 the card (overflow hidden) is squeezed to its border.
 */
const CARD_CLASS = "h-auto shrink-0";

/** The most rows in one group: every group holds this many lines, so the card height never changes. */
const ROWS_PER_GROUP = 4;

const ONUS = "onus.access";
const OLTS = "olts.access";
const NOC = "monitoring.summary";

function groups(data: DashboardDeviceSummary): Group[] {
  const { olts, onus, incidents } = data;

  return [
    {
      key: "olts",
      titleKey: "dashboard.devices.groups.olts",
      rows: [
        { key: "olt_up", labelKey: "dashboard.devices.rows.up", value: olts.up, tone: "plain", dot: DOT.good, href: "/olts", permission: OLTS },
        { key: "olt_down", labelKey: "dashboard.devices.rows.down", value: olts.down, tone: "danger", dot: DOT.low, href: "/olts", permission: OLTS },
        { key: "olt_unreachable", labelKey: "dashboard.devices.rows.unreachable", value: olts.unreachable, tone: "warning", dot: DOT.near_limit, href: "/olts", permission: OLTS },
        { key: "olt_not_monitored", labelKey: "dashboard.devices.rows.not_monitored", value: olts.not_monitored, tone: "plain", dot: DOT.unknown, href: "/olts", permission: OLTS },
      ],
    },
    {
      key: "down",
      titleKey: "dashboard.devices.groups.down",
      rows: [
        { key: "los", labelKey: "dashboard.devices.rows.los", value: onus.los, tone: "danger", dot: DOT.down, href: "/onus?status=los", permission: ONUS },
        { key: "dying_gasp", labelKey: "dashboard.devices.rows.dying_gasp", value: onus.dying_gasp, tone: "danger", dot: DOT.down, href: "/onus?status=dying_gasp", permission: ONUS },
        { key: "offline", labelKey: "dashboard.devices.rows.offline", value: onus.offline, tone: "danger", dot: DOT.down, href: "/onus?status=offline", permission: ONUS },
        { key: "unknown", labelKey: "dashboard.devices.rows.unknown", value: onus.unknown, tone: "plain", dot: DOT.unknown, href: "/onus?status=unknown", permission: ONUS },
      ],
    },
    {
      key: "signal",
      titleKey: "dashboard.devices.groups.signal",
      rows: [
        { key: "good", labelKey: "dashboard.devices.rows.good", value: onus.good, tone: "plain", dot: DOT.good },
        { key: "near_limit", labelKey: "dashboard.devices.rows.near_limit", value: onus.near_limit, tone: "warning", dot: DOT.near_limit, href: "/onus?near_limit=1", permission: ONUS },
        { key: "low", labelKey: "dashboard.devices.rows.low", value: onus.low, tone: "danger", dot: DOT.low, href: "/onus?low_power=1", permission: ONUS },
        { key: "too_strong", labelKey: "dashboard.devices.rows.too_strong", value: onus.too_strong, tone: "warning", dot: DOT.too_strong },
      ],
    },
    {
      key: "outages",
      titleKey: "dashboard.devices.groups.outages",
      rows: [
        { key: "open_outages", labelKey: "dashboard.devices.rows.open_outages", value: incidents.open_outages, tone: "danger", href: "/noc", permission: NOC },
        { key: "pon_ports_down", labelKey: "dashboard.devices.rows.pon_ports_down", value: incidents.pon_ports_down, tone: "danger", href: "/noc", permission: NOC },
        { key: "uplinks_down", labelKey: "dashboard.devices.rows.uplinks_down", value: incidents.uplinks_down, tone: "danger", href: "/noc", permission: NOC },
      ],
    },
  ];
}

// The bar's fill colours, matching DOT.
const FILL = {
  good: "fill-emerald-600",
  near_limit: "fill-amber-400",
  low: "fill-red-500",
  too_strong: "fill-orange-600",
  down: "fill-violet-500",
  unknown: "fill-zinc-400 dark:fill-zinc-500",
} as const;

type BarSlice = { key: string; value: number; className: string };

/** The bar under the headline: every ONU in one slice, in the order of the groups below. */
function barSlices(data: DashboardDeviceSummary): BarSlice[] {
  const { onus } = data;
  return [
    { key: "good", value: onus.good, className: FILL.good },
    { key: "near_limit", value: onus.near_limit, className: FILL.near_limit },
    { key: "low", value: onus.low, className: FILL.low },
    { key: "too_strong", value: onus.too_strong, className: FILL.too_strong },
    { key: "down", value: onus.los + onus.dying_gasp + onus.offline, className: FILL.down },
    { key: "unknown", value: onus.unknown + onus.no_reading, className: FILL.unknown },
  ];
}

/** A thin bar split by share (SVG, so the widths are attributes, not inline styles). Grey track while empty. */
function OnuBar({ slices, total, label }: { slices: BarSlice[]; total: number; label: string }) {
  let x = 0;
  const parts = slices
    .filter((slice) => slice.value > 0 && total > 0)
    .map((slice) => {
      const width = (slice.value / total) * 100;
      const part = { ...slice, x, width };
      x += width;
      return part;
    });

  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <svg viewBox="0 0 100 1" preserveAspectRatio="none" className="block h-full w-full" role="img" aria-label={label}>
        {parts.map((part) => (
          <rect key={part.key} x={part.x} y={0} width={part.width} height={1} className={part.className} />
        ))}
      </svg>
    </div>
  );
}

const VALUE_TONE: Record<Tone, string> = {
  danger: "text-red-600 dark:text-red-400",
  warning: "text-amber-600 dark:text-amber-400",
  plain: "text-foreground",
};

/**
 * The network devices card (decided with the user 2026-12-20): OLT states, ONUs online with a bar of every ONU,
 * down ONUs by cause, online ONUs by signal, and open port outages. Each line opens the page it counts. Full
 * width under the summary cards; every line keeps its height while loading, so nothing moves.
 */
export default function DashboardDeviceSummaryCard({ data, isLoading, isError, accent = DASHBOARD_CARD_ACCENTS.devices }: Props) {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();

  if (isError) {
    return (
      <DashboardAccentCard accent={accent} className={CARD_CLASS}>
        <div className="flex min-h-[120px] items-center justify-center p-4">
          <p className="text-sm text-destructive">{t("common.failed_to_load_data")}</p>
        </div>
      </DashboardAccentCard>
    );
  }

  const { onus, onu_data: onuData } = data;
  const share = onus.total > 0 ? Math.round((onus.online / onus.total) * 100) : 0;
  const slices = barSlices(data);

  return (
    <DashboardAccentCard accent={accent} className={CARD_CLASS}>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="flex min-w-0 items-center gap-3">
            <DashboardCardIcon accent={accent} />
            <div className="grid min-w-0">
              <p className="truncate text-sm text-muted-foreground">{t("dashboard.cards.devices")}</p>
              {/* A div, not a p: the loading skeleton inside is a div. */}
              <div className="flex h-7 items-center truncate text-xl font-bold tracking-tight tabular-nums text-foreground">
                {isLoading ? (
                  <Skeleton className="h-5 w-40" />
                ) : (
                  <>
                    <DisplayCount amount={onus.online} />
                    <span className="mx-1 text-muted-foreground">/</span>
                    <DisplayCount amount={onus.total} />
                    <span className="ml-2 truncate text-sm font-normal text-muted-foreground">
                      {t("dashboard.devices.onus_online", { percent: share })}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex h-5 min-w-0 items-center text-xs text-muted-foreground">
            {isLoading ? (
              <Skeleton className="h-3 w-48" />
            ) : (
              <span className="truncate">
                {onuData.last_poll_at
                  ? t("dashboard.devices.as_of", { time: formatDateTime(onuData.last_poll_at) })
                  : t("dashboard.devices.never_polled")}
                {onuData.olts_not_polled > 0 && (
                  <span className="text-amber-600 dark:text-amber-400">
                    {" · "}
                    {t("dashboard.devices.not_polled", { count: onuData.olts_not_polled, total: onuData.olts_total })}
                  </span>
                )}
              </span>
            )}
          </div>
        </div>

        <OnuBar slices={isLoading ? [] : slices} total={onus.total} label={t("dashboard.devices.bar_label")} />

        <div className="grid gap-x-6 gap-y-3 border-t border-dashed pt-3 sm:grid-cols-2 xl:grid-cols-4">
          {groups(data).map((group) => (
            <div key={group.key} className="grid content-start gap-1">
              <p className="h-4 truncate text-xs font-medium text-muted-foreground">{t(group.titleKey)}</p>
              {Array.from({ length: ROWS_PER_GROUP }, (_, index) => {
                const row = group.rows[index];
                if (!row) return <div key={`empty-${index}`} className="h-6" aria-hidden="true" />;
                return <DeviceRow key={row.key} row={row} isLoading={isLoading} canOpen={!row.permission || hasPermission(row.permission)} />;
              })}
            </div>
          ))}
        </div>
      </div>
    </DashboardAccentCard>
  );
}

function DeviceRow({ row, isLoading, canOpen }: { row: Row; isLoading: boolean; canOpen: boolean }) {
  const { t } = useTranslation();
  const content = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn("size-2 shrink-0 rounded-full", row.dot ?? "bg-transparent")} aria-hidden="true" />
        <span className="truncate text-muted-foreground">{t(row.labelKey)}</span>
      </span>
      {isLoading ? (
        <Skeleton className="h-3 w-10" />
      ) : (
        <span className={cn("shrink-0 font-medium tabular-nums", row.value > 0 ? VALUE_TONE[row.tone] : "text-muted-foreground")}>
          <DisplayCount amount={row.value} />
        </span>
      )}
    </>
  );
  const className = "flex h-6 items-center justify-between gap-3 rounded-sm px-1 -mx-1 text-xs";

  if (row.href && canOpen && !isLoading) {
    return (
      <Link href={row.href} className={cn(className, "transition-colors hover:bg-muted")}>
        {content}
      </Link>
    );
  }

  return <div className={className}>{content}</div>;
}
