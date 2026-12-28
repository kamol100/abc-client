"use client";

import Card from "@/components/card";
import DashboardChartSkeleton from "@/components/dashboard/dashboard-chart-skeleton";
import {
  buildBilledCollected,
  formatCompactAmount,
  type BilledCollectedMonth,
} from "@/components/dashboard/dashboard-graph-model";
import type { DashboardGraph } from "@/components/dashboard/dashboard-type";
import DashboardFilterSelect from "@/components/dashboard/dashboard-filter-select";
import DisplayCount from "@/components/display-count";
import MyTooltip from "@/components/my-tooltip";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  graph: DashboardGraph;
  yearFilter: string;
  setYearFilter: (year: string) => void;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
};

/* The fund statement's tones: green for money collected, orange for money still out. */
const COLLECTED_BG = "bg-[hsl(var(--statement-received))]";
const DUE_BG = "bg-[hsl(var(--statement-paid))]";

/* The tallest bar takes this share of the plot's height; the rest is room for the label above it. */
const BAR_ROOM = 0.86;

const Tile = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="rounded-md border px-3 py-2.5">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="mt-0.5 truncate text-lg font-semibold tabular-nums">{children}</p>
  </div>
);

const Swatch = ({ className }: { className: string }) => (
  <span className={cn("size-2.5 shrink-0 rounded-sm", className)} aria-hidden="true" />
);

const MonthTooltip = ({ month }: { month: BilledCollectedMonth }) => {
  const { t } = useTranslation();
  const lines: Array<[string, number, string | null]> = [
    [t("dashboard.graph.billed"), month.billed, null],
    [t("dashboard.graph.collected"), month.collected, COLLECTED_BG],
    [t("dashboard.graph.still_due"), month.due, DUE_BG],
  ];

  return (
    <div className="space-y-1 text-xs">
      <p className="font-semibold">
        {month.month}
        {month.rate !== null && <span className="font-normal"> · {month.rate}%</span>}
      </p>
      {lines.map(([label, amount, swatch]) => (
        <p key={label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5">
            {swatch && <Swatch className={swatch} />}
            {label}
          </span>
          <span className="tabular-nums">{formatMoney(amount, 2)}</span>
        </p>
      ))}
    </div>
  );
};

/**
 * The dashboard graph: one bar per month for what was billed in it, split into
 * collected and still due, with the share collected above the bar.
 */
export default function DashboardRevenueChart({
  graph,
  yearFilter,
  setYearFilter,
  isLoading,
  isFetching,
  isError,
}: Props) {
  const { t } = useTranslation();

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, i) => {
      const value = String(currentYear - i);
      return { value, label: value };
    });
  }, []);

  const view = useMemo(() => buildBilledCollected(graph), [graph]);

  // Where the plot is wider than its box (a phone), it opens at the latest months, not at January.
  const plotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const plot = plotRef.current;
    if (plot) plot.scrollLeft = plot.scrollWidth;
  }, [view, isLoading]);

  return (
    <Card className="p-4 md:p-5">
      {isLoading ? (
        <DashboardChartSkeleton />
      ) : isError ? (
        <p className="text-sm text-destructive">{t("common.failed_to_load_data")}</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold">{t("dashboard.graph.title")}</h2>
                {isFetching && (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t("common.loading")} />
                )}
              </div>
              <p className="text-sm text-muted-foreground">{t("dashboard.graph.subtitle")}</p>
            </div>
            <DashboardFilterSelect
              value={yearFilter}
              options={yearOptions}
              onValueChange={setYearFilter}
              placeholderKey="dashboard.filters.year.label"
              className="w-full md:w-44"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label={t("dashboard.graph.billed")}>
              <DisplayCount amount={view.billed} translation={false} formatCurrency />
            </Tile>
            <Tile label={t("dashboard.graph.collected")}>
              <DisplayCount amount={view.collected} translation={false} formatCurrency />
            </Tile>
            <Tile label={t("dashboard.graph.still_due")}>
              <DisplayCount amount={view.due} translation={false} formatCurrency />
            </Tile>
            <Tile label={t("dashboard.graph.collection_rate")}>{view.rate === null ? "—" : `${view.rate}%`}</Tile>
          </div>

          {/* Twelve bars need room: on a phone the plot scrolls inside its own box. */}
          <div ref={plotRef} className="overflow-x-auto pb-1">
            <div className="min-w-[640px]">
              {view.hasData ? (
                <ul className="flex h-64 items-stretch gap-3 border-b px-1" aria-label={t("dashboard.graph.title")}>
                  {view.months.map((month, index) => (
                    <li key={`${month.month}-${index}`} className="flex min-w-0 flex-1 flex-col">
                      <MyTooltip
                        content={<MonthTooltip month={month} />}
                        delay={100}
                        disabled={month.billed <= 0}
                        triggerClassName="flex h-full w-full flex-col items-center justify-end gap-1"
                      >
                        <span className="text-xs font-semibold tabular-nums">
                          {month.rate === null ? "" : `${month.rate}%`}
                        </span>
                        {/* Heights are each amount's share of the tallest bar: data, so not Tailwind classes. */}
                        <span
                          className="flex w-full max-w-10 flex-col gap-0.5"
                          style={{ height: `${(month.collectedShare + month.dueShare) * BAR_ROOM}%` }}
                        >
                          {month.due > 0 && (
                            <span
                              className={cn("min-h-0.5 w-full rounded-t", DUE_BG)}
                              style={{ flexGrow: month.due }}
                            />
                          )}
                          {month.collected > 0 && (
                            <span
                              className={cn("min-h-0.5 w-full", COLLECTED_BG, month.due <= 0 && "rounded-t")}
                              style={{ flexGrow: month.collected }}
                            />
                          )}
                        </span>
                      </MyTooltip>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex h-64 items-center justify-center border-b text-sm text-muted-foreground">
                  {t("dashboard.graph.empty")}
                </div>
              )}
              <ul className="mt-1.5 flex gap-3 px-1" aria-hidden="true">
                {view.months.map((month, index) => (
                  <li key={`${month.month}-${index}`} className="min-w-0 flex-1 text-center">
                    <span className="block truncate text-xs text-muted-foreground">{month.month}</span>
                    <span className="block h-4 truncate text-[11px] tabular-nums text-muted-foreground">
                      {month.billed > 0 ? formatCompactAmount(month.billed) : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="flex items-center gap-2">
              <Swatch className={COLLECTED_BG} />
              {t("dashboard.graph.collected")}
            </span>
            <span className="flex items-center gap-2">
              <Swatch className={DUE_BG} />
              {t("dashboard.graph.still_due")}
            </span>
          </div>
        </div>
      )}
    </Card>
  );
}
