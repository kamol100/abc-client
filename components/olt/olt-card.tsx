"use client";

import Link from "next/link";
import { AlertTriangle, Clock, Server } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import MonitorStateBadge from "@/components/monitoring/monitor-state-badge";
import { formatDateTime, useMonitoringFormat } from "@/components/monitoring/monitoring-format";
import { oltProblemText, oltRowActions } from "@/components/olt/olt-column";
import { ONU_SIGNAL_SLICES, signalCounts } from "@/components/olt/olt-signal";
import type { OltRow } from "@/components/olt/olt-type";
import OnuDonut from "@/components/olt/onu-donut";
import { staleNoteText } from "@/components/onu/onu-freshness";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface Props {
    olt: OltRow;
    canShow: boolean;
    canPing: boolean;
}

/*
 * Each part of the card has a fixed height (header h-11, body h-40, note h-4, footer h-11), so cards line up
 * in the grid whatever the text, and the skeleton below has the same shape.
 */

/** One OLT in the grid view: status, ONUs by signal as a ring and legend, clients, last poll and the row actions. */
export default function OltCard({ olt, canShow, canPing }: Props) {
    const { t } = useTranslation();
    const { relative } = useMonitoringFormat();
    const problem = oltProblemText(olt, t);
    const counts = signalCounts(olt);
    const total = ONU_SIGNAL_SLICES.reduce((sum, slice) => sum + counts[slice.key], 0);
    // Last polled counts while the OLT is down / not polled: muted, with how old they are.
    const staleNote = staleNoteText(olt.onu_data, t);
    const vendor = olt.vendor ? t(`olt.vendor.${olt.vendor}`, { defaultValue: olt.vendor }) : null;
    const subline = [olt.model, olt.network?.name].filter(Boolean).join(" · ");
    const lastPoll = olt.access?.last_poll_at ?? null;

    return (
        <Card className="flex flex-col gap-3 p-4">
            <div className="flex h-11 items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Server className="size-5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex min-w-0 items-center gap-1.5">
                        {canShow ? (
                            <Link href={`/olts/view/${olt.id}`} className="truncate font-semibold hover:underline">
                                {olt.name}
                            </Link>
                        ) : (
                            <span className="truncate font-semibold">{olt.name}</span>
                        )}
                        {problem && (
                            <span title={problem} className="inline-flex shrink-0 text-destructive">
                                <AlertTriangle className="size-4" aria-hidden />
                                <span className="sr-only">{problem}</span>
                            </span>
                        )}
                    </div>
                    <span className="truncate text-xs text-muted-foreground">{subline || "—"}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                    {vendor && (
                        <span className="hidden rounded-md border px-1.5 py-0.5 text-xs font-medium text-muted-foreground sm:inline">
                            {vendor}
                        </span>
                    )}
                    <MonitorStateBadge state={olt.monitor_state} />
                </div>
            </div>

            <div className={cn("flex h-40 items-center gap-4 transition-opacity", staleNote && "opacity-60")}>
                <OnuDonut
                    className="size-32"
                    label={t("olt.grid.donut_aria", { total })}
                    segments={ONU_SIGNAL_SLICES.map((slice) => ({ key: slice.key, value: counts[slice.key], ring: slice.ring }))}
                >
                    <span className="text-2xl font-semibold tabular-nums">{total}</span>
                    <span className="text-xs text-muted-foreground">{t("olt.grid.onus")}</span>
                </OnuDonut>
                <ul className="flex min-w-0 flex-1 flex-col divide-y divide-border">
                    {ONU_SIGNAL_SLICES.map((slice) => (
                        <li key={slice.key} className="flex items-center justify-between gap-2 py-0.5 text-sm">
                            <span className="flex min-w-0 items-center gap-2">
                                <span className={cn("size-2.5 shrink-0 rounded-sm", slice.dot)} aria-hidden />
                                <span className="truncate text-muted-foreground">{t(`olt.grid.signal.${slice.key}`)}</span>
                            </span>
                            <span className="font-semibold tabular-nums">{counts[slice.key]}</span>
                        </li>
                    ))}
                </ul>
            </div>
            <p className="-mt-2 h-4 truncate text-xs text-muted-foreground" title={staleNote ?? undefined}>
                {staleNote}
            </p>

            <div className="flex h-11 items-center justify-between gap-2 border-t pt-2">
                <div className="flex min-w-0 items-center gap-2 text-sm">
                    <span className="shrink-0">
                        <span className="font-semibold tabular-nums text-primary">{olt.clients_total}</span>{" "}
                        <span className="text-muted-foreground">{t("olt.grid.clients")}</span>
                    </span>
                    <span
                        className="flex min-w-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground"
                        title={t("olt.grid.polled", { time: lastPoll ? formatDateTime(lastPoll, true) : t("monitoring.never") })}
                    >
                        <Clock className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">{relative(lastPoll)}</span>
                    </span>
                </div>
                <RowActions defaultStyle="icons" actions={oltRowActions(olt, { canShow, canPing })} />
            </div>
        </Card>
    );
}

/** A placeholder card with the same parts and heights as OltCard. */
export function OltCardSkeleton() {
    return (
        <Card className="flex flex-col gap-3 p-4" aria-hidden>
            <div className="flex h-11 items-start gap-3">
                <Skeleton className="size-10 rounded-lg" />
                <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4 w-2/5" />
                    <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <div className="flex h-40 items-center gap-4">
                <Skeleton className="size-32 rounded-full" />
                <div className="flex flex-1 flex-col gap-3">
                    {ONU_SIGNAL_SLICES.map((slice) => (
                        <Skeleton key={slice.key} className="h-3.5 w-full" />
                    ))}
                </div>
            </div>
            <div className="-mt-2 h-4" />
            <div className="flex h-11 items-center justify-between gap-2 border-t pt-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-6 w-24" />
            </div>
        </Card>
    );
}
