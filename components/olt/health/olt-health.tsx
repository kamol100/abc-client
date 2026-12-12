"use client";

import { useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { ArrowLeft, Cpu, MemoryStick, Thermometer } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import LoadError from "@/components/monitoring/load-error";
import MonitorStateBadge from "@/components/monitoring/monitor-state-badge";
import NotAnsweringBadge from "@/components/monitoring/not-answering-badge";
import { formatDateTime, useMonitoringFormat } from "@/components/monitoring/monitoring-format";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";
import OltPollButton from "../olt-poll-button";
import type { PollWait } from "../olt-poll";
import HealthGauge from "./health-gauge";
import HealthTrendCard from "./health-trend-card";
import OnuStatusCard from "./onu-status-card";
import PonCapacityCard from "./pon-capacity-card";
import { GAUGE_MAX, formatReading } from "./olt-health-format";
import type { HealthRange, OltHealth, TrendMetric } from "./olt-health-type";

/** The OLT health check page (/olts/view/{id}/health): gauges, ONU status, PON capacity and trends. */
export default function OltHealthView({ oltId }: { oltId: string }) {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { relative, duration } = useMonitoringFormat();
    const [range, setRange] = useState<HealthRange>("24h");
    const [metric, setMetric] = useState<TrendMetric>("cpu_pct");
    // Set while "Poll now" runs: refetch every 3 s until access.last_poll_at moves (as on the OLT page).
    const [pollWait, setPollWait] = useState<PollWait | null>(null);

    const { data, isLoading, isFetching, isPlaceholderData, error, refetch, dataUpdatedAt } = useApiQuery<ApiResponse<OltHealth>>({
        queryKey: ["olts", "health", oltId, range],
        url: `olts/${oltId}/health`,
        params: { range },
        pagination: false,
        placeholderData: keepPreviousData,
        refetchInterval: pollWait !== null ? 3_000 : 60_000,
    });
    const report = data?.data;

    if (isLoading && !report) return <HealthSkeleton />;
    if (!report) return <LoadError error={error} onRetry={() => refetch()} loading={isFetching} />;

    const { olt, health, onus, pon, access } = report;
    const facts = [olt.vendor && t(`olt.vendor.${olt.vendor}`, { defaultValue: olt.vendor }), olt.model, olt.device_ip, olt.network?.name].filter(Boolean);
    const readingAt = health.sampled_at
        ? t(health.stale ? "olt.health.reading_stale" : "olt.health.reading_at", { time: relative(health.sampled_at) })
        : t("olt.health.no_reading");
    const onuAsOf = report.onu_data.fresh ? null : t("olt.health.onus.as_of", { time: relative(report.onu_data.as_of) });

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
                <MyButton variant="default" size="icon" url={`/olts/view/${oltId}`} aria-label={t("olt.health.back")}>
                    <ArrowLeft className="h-4 w-4" />
                </MyButton>
                <div className="flex min-w-0 flex-col">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-lg font-semibold">{t("olt.health.heading", { name: olt.name })}</h1>
                        <MonitorStateBadge state={olt.monitor_state} />
                        {/* No failure count here: only "unreachable" gets its reason (customers online). */}
                        <NotAnsweringBadge state={olt.monitor_state} failures={null} threshold={null} via={olt.monitor_via} />
                    </div>
                    <span className="text-sm text-muted-foreground">{facts.join(" · ")}</span>
                </div>
                <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                    <span className="text-xs text-muted-foreground" title={access.last_poll_at ? formatDateTime(access.last_poll_at) : undefined}>
                        {access.last_poll_at ? t("olt.poll.last", { time: relative(access.last_poll_at) }) : t("olt.access.never_polled")}
                    </span>
                    {access.configured && hasPermission("olts.poll") && (
                        <OltPollButton
                            oltId={oltId}
                            lastPollAt={access.last_poll_at}
                            lastPollError={null}
                            lastPollFailed={access.last_poll_failed}
                            lastPollErrorKey={access.last_poll_error_key}
                            wait={pollWait}
                            onWaitChange={setPollWait}
                            disabledReason={!olt.vendor || olt.vendor === "generic" ? t("olt.poll.needs_vendor") : null}
                        />
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Card className="flex flex-col gap-4 p-4 sm:p-5 lg:col-span-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                            <h2 className="text-base font-semibold">{t("olt.health.system.title")}</h2>
                            <p className={cn("text-sm", health.stale ? "text-amber-600 dark:text-amber-500" : "text-muted-foreground")} title={health.sampled_at ? formatDateTime(health.sampled_at) : undefined}>
                                {readingAt}
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-3 py-1.5 text-sm">
                            <span className={cn("h-2 w-2 rounded-full", health.stale ? "bg-zinc-400" : "bg-green-600 ring-[3px] ring-green-600/20")} />
                            {t(health.stale ? "olt.health.telemetry_paused" : "olt.health.telemetry_live")}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <HealthGauge
                            icon={Cpu}
                            label={t("olt.health.system.cpu")}
                            value={health.cpu_pct.value}
                            valueText={formatReading("cpu_pct", health.cpu_pct.value)}
                            max={GAUGE_MAX.cpu_pct}
                            caption={olt.model}
                            level={health.cpu_pct.level}
                        />
                        <HealthGauge
                            icon={MemoryStick}
                            label={t("olt.health.system.memory")}
                            value={health.memory_pct.value}
                            valueText={formatReading("memory_pct", health.memory_pct.value)}
                            max={GAUGE_MAX.memory_pct}
                            caption={t("olt.health.system.memory_caption")}
                            level={health.memory_pct.level}
                        />
                        <HealthGauge
                            icon={Thermometer}
                            label={t("olt.health.system.chassis")}
                            value={health.chassis_temp_c.value}
                            valueText={formatReading("chassis_temp_c", health.chassis_temp_c.value)}
                            max={GAUGE_MAX.chassis_temp_c}
                            caption={t("olt.health.system.chassis_caption")}
                            level={health.chassis_temp_c.level}
                        />
                    </div>

                    <dl className="mt-auto grid grid-cols-1 gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-3">
                        <Fact
                            label={t("olt.health.system.optic")}
                            value={health.optic_temp_max_c == null ? t("olt.health.not_reported") : t("olt.health.system.optic_value", { value: formatReading("chassis_temp_c", health.optic_temp_max_c) })}
                            tone={health.optic_temp_max_c == null ? undefined : health.optic_temp_max_c >= 70 ? "text-red-600 dark:text-red-500" : "text-green-600 dark:text-green-500"}
                            hint={t("olt.health.system.optic_hint")}
                        />
                        <Fact
                            label={t("olt.health.system.uptime")}
                            value={health.uptime_seconds == null ? t("olt.health.not_reported") : duration(health.uptime_seconds)}
                            tone={health.uptime_seconds == null ? undefined : "text-green-600 dark:text-green-500"}
                            hint={t("olt.health.system.uptime_hint")}
                        />
                        <Fact label={t("olt.health.system.snmp")} value={access.snmp_endpoint ?? (access.configured ? t("olt.health.system.snmp_hidden") : t("olt.health.system.snmp_none"))} mono={!!access.snmp_endpoint} />
                    </dl>
                </Card>

                <OnuStatusCard onus={onus} asOf={onuAsOf} />
            </div>

            <PonCapacityCard pon={pon} onus={onus} model={olt.model} />

            <HealthTrendCard
                trend={report.trend.points}
                levels={health.levels}
                range={range}
                onRangeChange={setRange}
                metric={metric}
                onMetricChange={setMetric}
                refreshing={isPlaceholderData}
                now={dataUpdatedAt || Date.now()}
            />
        </div>
    );
}

function Fact({ label, value, tone, hint, mono }: { label: string; value: string; tone?: string; hint?: string; mono?: boolean }) {
    return (
        <div className="flex min-w-0 flex-col gap-1" title={hint}>
            <dt className="truncate text-xs text-muted-foreground">{label}</dt>
            <dd className={cn("truncate text-sm font-semibold", mono && "font-mono font-medium", tone)}>{value}</dd>
        </div>
    );
}

/** Same grid and heights as the loaded page, so nothing moves when the data arrives. */
function HealthSkeleton() {
    return (
        <div className="flex flex-col gap-4" aria-busy="true">
            <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9" />
                <div className="flex flex-col gap-1.5">
                    <Skeleton className="h-6 w-56" />
                    <Skeleton className="h-4 w-72" />
                </div>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Skeleton className="h-[420px] rounded-lg lg:col-span-2" />
                <Skeleton className="h-[420px] rounded-lg" />
            </div>
            <Skeleton className="h-[440px] rounded-lg" />
            <Skeleton className="h-[340px] rounded-lg" />
        </div>
    );
}
