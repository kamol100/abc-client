"use client";

import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import DashboardFilterSelect from "@/components/dashboard/dashboard-filter-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { formatReading, trendAxisMax, trendRuns } from "./olt-health-format";
import type { HealthRange, HealthTrendPoint, OltHealth, TrendMetric } from "./olt-health-type";

const W = 1000;
const H = 220;
const TICKS = 6;

export const RANGES: { value: HealthRange; labelKey: string; tick: string; seconds: number }[] = [
    { value: "24h", labelKey: "monitoring.period.24h", tick: "HH:mm", seconds: 86400 },
    { value: "7d", labelKey: "monitoring.period.7d", tick: "dd MMM", seconds: 7 * 86400 },
    { value: "30d", labelKey: "monitoring.period.30d", tick: "dd MMM", seconds: 30 * 86400 },
];

const METRICS: TrendMetric[] = ["cpu_pct", "memory_pct", "chassis_temp_c", "onus_online"];

interface Props {
    trend: HealthTrendPoint[];
    levels: OltHealth["health"]["levels"];
    range: HealthRange;
    onRangeChange: (range: HealthRange) => void;
    metric: TrendMetric;
    onMetricChange: (metric: TrendMetric) => void;
    /** The range is being refetched: the old line stays, dimmed. */
    refreshing: boolean;
    /** End of the x-axis (the response time). */
    now: number;
}

/** CPU, memory, chassis temperature or ONUs online over the range, one line, with the "high" limit dashed. */
export default function HealthTrendCard({ trend, levels, range, onRangeChange, metric, onMetricChange, refreshing, now }: Props) {
    const { t } = useTranslation();
    const spec = RANGES.find((item) => item.value === range) ?? RANGES[0];
    const start = now - spec.seconds * 1000;
    const span = spec.seconds * 1000;
    const high = metric === "onus_online" ? undefined : levels[metric]?.high;
    const yMax = trendAxisMax(metric, trend, high);
    const runs = trendRuns(trend, metric);

    const x = (at: number) => (((at - start) / span) * W).toFixed(1);
    const y = (value: number) => (H - (Math.min(value, yMax) / yMax) * (H - 6)).toFixed(1);
    const line = runs.map((run) => `M${run.map((p) => `${x(p.at)} ${y(p.value)}`).join(" L")}${run.length === 1 ? " h2" : ""}`).join(" ");
    const ticks = Array.from({ length: TICKS + 1 }, (_, i) => start + (span * i) / TICKS);
    const grid = ticks.slice(1, -1).map((tick) => `M${x(tick)} 0 V${H}`).join(" ");
    const latest = [...trend].reverse().find((point) => point[metric] != null)?.[metric] ?? null;
    const label = t("olt.health.trend.aria", { metric: t(`olt.health.trend.metric.${metric}`), range: t(spec.labelKey) });

    return (
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="text-base font-semibold">{t("olt.health.trend.title")}</h2>
                    <p className="text-sm text-muted-foreground">
                        {t("olt.health.trend.latest", { value: formatReading(metric, latest) })}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <ToggleGroup
                        type="single"
                        value={metric}
                        onValueChange={(value) => value && onMetricChange(value as TrendMetric)}
                        variant="outline"
                        size="sm"
                        aria-label={t("olt.health.trend.metric_label")}
                        className="flex-wrap justify-start"
                    >
                        {METRICS.map((item) => (
                            <ToggleGroupItem key={item} value={item} className="px-3 text-xs">
                                {t(`olt.health.trend.metric.${item}`)}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                    <DashboardFilterSelect
                        value={range}
                        onValueChange={(value) => onRangeChange(value as HealthRange)}
                        options={RANGES}
                        placeholderKey="monitoring.period.label"
                        ariaLabel={t("monitoring.period.label")}
                        className="h-9 w-32"
                    />
                </div>
            </div>

            <div className="flex gap-2">
                <div className="flex h-[220px] w-9 shrink-0 flex-col justify-between text-right text-[11px] tabular-nums text-muted-foreground">
                    <span>{formatReading(metric, yMax)}</span>
                    <span>{formatReading(metric, yMax / 2)}</span>
                    <span>{formatReading(metric, 0)}</span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="relative">
                        <svg
                            viewBox={`0 0 ${W} ${H}`}
                            preserveAspectRatio="none"
                            role="img"
                            aria-label={label}
                            className={cn("block h-[220px] w-full border-b border-l border-border transition-opacity", refreshing && "opacity-60")}
                        >
                            <title>{label}</title>
                            <path d={`M0 ${H / 2} H${W}`} className="stroke-border" strokeDasharray="4 4" fill="none" vectorEffect="non-scaling-stroke" />
                            <path d={grid} className="stroke-muted" fill="none" vectorEffect="non-scaling-stroke" />
                            {high != null && high <= yMax && (
                                <path d={`M0 ${y(high)} H${W}`} className="stroke-red-600/70" strokeDasharray="6 4" fill="none" vectorEffect="non-scaling-stroke" />
                            )}
                            <path d={line} className="stroke-primary" strokeWidth={2} strokeLinejoin="round" fill="none" vectorEffect="non-scaling-stroke" />
                        </svg>
                        {runs.length === 0 && (
                            <p className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-muted-foreground">
                                {t("olt.health.trend.empty")}
                            </p>
                        )}
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                        {ticks.map((tick, index) => (
                            <span key={tick} className={cn(index % 2 === 1 && "hidden sm:inline")}>
                                {format(tick, spec.tick)}
                            </span>
                        ))}
                    </div>
                    {/* Always rendered (invisible for ONUs) so switching the metric does not move the page. */}
                    <p className={cn("flex h-4 items-center gap-1.5 text-xs text-muted-foreground", high == null && "invisible")} aria-hidden={high == null}>
                        <span className="h-0 w-4 border-t border-dashed border-red-600/70" />
                        {high != null && t("olt.health.trend.high_line", { value: formatReading(metric, high) })}
                    </p>
                </div>
            </div>
        </Card>
    );
}
