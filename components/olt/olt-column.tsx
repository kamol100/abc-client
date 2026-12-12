"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Activity, AlertTriangle, Eye, Radio } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { staleNoteText } from "@/components/onu/onu-freshness";
import { cn } from "@/lib/utils";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { usePermissions } from "@/context/app-provider";
import MonitorStateBadge from "@/components/monitoring/monitor-state-badge";
import PingDialog from "@/components/monitoring/ping-dialog";
import { formatDateTime, formatMs, formatPct, useMonitoringFormat } from "@/components/monitoring/monitoring-format";
import { OltRow } from "@/components/olt/olt-type";

// Column ids double as `common.<id>` keys for the column toggle.
export function useOltColumns(): ColumnDef<OltRow>[] {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { relative } = useMonitoringFormat();
    const canShow = hasPermission("olts.show");
    const canPing = hasPermission("devices.ping");

    // Memoized: flexRender treats each `cell` function as a component type, so new functions on every
    // render remount the cells, which closed the row's Ping dialog when the list refetched after a ping.
    return useMemo<ColumnDef<OltRow>[]>(() => [
        {
            id: "name",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.name" />,
            cell: ({ row }) => {
                const access = row.original.access;
                // The last poll or connection test failed: PON/ONU data may be stale.
                // Users without olts.access-settings get `last_poll_failed` but no error text.
                const problem = access?.last_poll_error
                    ? t("olt.table.poll_failed", { error: access.last_poll_error })
                    : access?.last_poll_failed
                        ? t("olt.poll.failed")
                        : access?.last_test_ok === false
                        ? t("olt.table.test_failed")
                        : null;
                return (
                    <div className="flex items-center gap-1.5">
                        {canShow ? (
                            <Link href={`/olts/view/${row.original.id}`} className="font-semibold hover:underline">
                                {row.original.name}
                            </Link>
                        ) : (
                            <span className="font-semibold">{row.original.name}</span>
                        )}
                        {problem && (
                            <span title={problem} className="inline-flex text-destructive">
                                <AlertTriangle className="h-4 w-4" aria-hidden />
                                <span className="sr-only">{problem}</span>
                            </span>
                        )}
                    </div>
                );
            },
            enableSorting: false,
            enableHiding: false,
        },
        {
            id: "olt_state",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.status" />,
            cell: ({ row }) => (
                <div className="flex flex-col items-start gap-0.5">
                    <MonitorStateBadge state={row.original.monitor_state} />
                    {row.original.monitor_state === "up" && (
                        <span className="text-xs tabular-nums text-muted-foreground">{formatMs(row.original.last_rtt_ms)}</span>
                    )}
                </div>
            ),
            enableSorting: false,
        },
        {
            id: "olt_ip",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.ip" />,
            cell: ({ row }) => <span className="font-mono text-sm">{row.original.device_ip || "—"}</span>,
            enableSorting: false,
        },
        {
            id: "olt_vendor",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.vendor_model" />,
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span>{row.original.vendor ? t(`olt.vendor.${row.original.vendor}`, { defaultValue: row.original.vendor }) : "—"}</span>
                    <span className="text-xs text-muted-foreground">{row.original.model || "—"}</span>
                </div>
            ),
            enableSorting: false,
        },
        {
            id: "olt_network",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.network" />,
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <span>{row.original.network?.name ?? "—"}</span>
                    {row.original.zone?.name && <span className="text-xs text-muted-foreground">{row.original.zone.name}</span>}
                </div>
            ),
            enableSorting: false,
        },
        {
            id: "olt_onus",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.onus" />,
            cell: ({ row }) => {
                // Last polled count while the OLT is down / not polled: muted, with how old it is.
                const note = staleNoteText(row.original.onu_data, t);
                return (
                    <span className={cn("tabular-nums", note && "text-muted-foreground")} title={note ?? undefined}>
                        {row.original.onus_online}/{row.original.onus_total}
                        {note && <span className="sr-only"> ({note})</span>}
                    </span>
                );
            },
            enableSorting: false,
        },
        {
            id: "olt_clients",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.clients" />,
            cell: ({ row }) => <span className="tabular-nums">{row.original.clients_total}</span>,
            enableSorting: false,
        },
        {
            id: "olt_uptime",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.uptime_24h" />,
            cell: ({ row }) => <span className="tabular-nums">{formatPct(row.original.uptime_24h)}</span>,
            enableSorting: false,
        },
        {
            id: "olt_checked",
            header: ({ column }) => <DataTableColumnHeader column={column} title="olt.table.last_checked" />,
            cell: ({ row }) => (
                <span
                    className={row.original.last_checked_at ? undefined : "text-muted-foreground"}
                    title={row.original.last_checked_at ? formatDateTime(row.original.last_checked_at) : undefined}
                >
                    {relative(row.original.last_checked_at)}
                </span>
            ),
            enableSorting: false,
        },
        {
            id: "actions",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} className="flex justify-end capitalize mr-3" title="common.actions" />
            ),
            cell: ({ row }) => (
                <RowActions
                    className="mr-3"
                    defaultStyle="icons"
                    actions={[
                        {
                            key: "view",
                            label: "olt.actions.view",
                            icon: Eye,
                            permitted: canShow,
                            href: `/olts/view/${row.original.id}`,
                        },
                        {
                            key: "health",
                            label: "olt.actions.health",
                            icon: Activity,
                            permitted: canShow,
                            href: `/olts/view/${row.original.id}/health`,
                        },
                        {
                            key: "ping",
                            label: "monitoring.ping.button",
                            icon: Radio,
                            permitted: canPing,
                            dialog: (state) => (
                                <PingDialog deviceId={row.original.id} deviceName={row.original.name} {...state} />
                            ),
                        },
                    ]}
                />
            ),
            enableSorting: false,
            enableHiding: false,
        },
    ], [t, canShow, canPing, relative]);
}
