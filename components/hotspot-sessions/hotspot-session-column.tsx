"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Unplug } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import { formatDataUsage } from "@/lib/helper/helper";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowDialogState } from "@/components/data-table/row-actions/row-actions";
import MyBadge from "@/components/my-badge";
import { MyDialog } from "@/components/my-dialog";
import { formatDateTime, useMonitoringFormat } from "@/components/monitoring/monitoring-format";
import { secondsLeft, type HotspotSessionRow } from "@/components/hotspot-sessions/hotspot-session-type";

const Empty: FC = () => <span className="text-muted-foreground">—</span>;

const SessionCode: FC<{ session: HotspotSessionRow }> = ({ session }) => (
    <div className="flex flex-col whitespace-nowrap">
        <span className="font-mono font-medium">{session.voucher?.code ?? ""}</span>
        {session.voucher?.phone && <span className="text-xs text-muted-foreground">{session.voucher.phone}</span>}
    </div>
);

/** The zone, and its owner when a reseller sells there. */
const SessionZone: FC<{ session: HotspotSessionRow }> = ({ session }) => (
    <div className="flex flex-col whitespace-nowrap">
        <span>{session.zone?.name ?? ""}</span>
        {session.reseller && <span className="text-xs text-muted-foreground">{session.reseller.name}</span>}
    </div>
);

const SessionState: FC<{ session: HotspotSessionRow }> = ({ session }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col items-start gap-1 whitespace-nowrap">
            <MyBadge type={session.online ? "success" : "closed"} variant="soft" size="sm">
                {t(`hotspot.session.state.${session.online ? "online" : "ended"}`)}
            </MyBadge>
            <span className="text-xs text-muted-foreground tabular-nums">
                {formatDateTime(session.online ? session.started_at : session.ended_at)}
            </span>
        </div>
    );
};

const SessionDuration: FC<{ session: HotspotSessionRow }> = ({ session }) => {
    const { duration } = useMonitoringFormat();

    return <span className="whitespace-nowrap tabular-nums">{duration(session.seconds)}</span>;
};

/** What is left of the voucher, not of the session: the customer can log in again until then. */
const SessionTimeLeft: FC<{ session: HotspotSessionRow }> = ({ session }) => {
    const { t } = useTranslation();
    const { duration } = useMonitoringFormat();
    const left = secondsLeft(session.voucher?.ends_at);

    if (session.voucher?.status === "finished" || left === 0) {
        return <span className="whitespace-nowrap text-muted-foreground">{t("hotspot.session.time_over")}</span>;
    }

    return left === null ? <Empty /> : <span className="whitespace-nowrap tabular-nums">{duration(left)}</span>;
};

/** This session's data, and under it what the voucher has used of its limit. */
const SessionData: FC<{ session: HotspotSessionRow }> = ({ session }) => {
    const { t } = useTranslation();
    const limit = session.voucher?.data_limit_gb;

    return (
        <div className="flex flex-col whitespace-nowrap tabular-nums">
            <span>{formatDataUsage(session.download_bytes + session.upload_bytes)}</span>
            {limit != null && session.voucher && (
                <span className="text-xs text-muted-foreground">
                    {t("hotspot.session.data_of_limit", { used: formatDataUsage(session.voucher.bytes_used), limit })}
                </span>
            )}
        </div>
    );
};

const DisconnectDialog: FC<{ session: HotspotSessionRow } & RowDialogState> = ({ session, open, onOpenChange }) => {
    const { mutateAsync: disconnect } = useApiMutation({
        url: `/hotspot-sessions/${session.id}/disconnect`,
        method: "POST",
        invalidateKeys: "hotspot-sessions",
        successMessage: "hotspot.session.disconnect.done",
    });

    return (
        <MyDialog
            size="sm"
            variant="destructive"
            title="hotspot.session.disconnect.title"
            titleValues={{ code: session.voucher?.code ?? "" }}
            description="hotspot.session.disconnect.confirmation"
            confirmText="hotspot.session.disconnect.action"
            open={open}
            onOpenChange={onOpenChange}
            onConfirm={async () => {
                await disconnect(undefined);
            }}
        />
    );
};

const SessionActions: FC<{ session: HotspotSessionRow }> = ({ session }) => {
    const { hasPermission } = usePermissions();

    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "disconnect",
                    label: "hotspot.session.disconnect.action",
                    icon: Unplug,
                    danger: true,
                    permitted: hasPermission("hotspot-sessions.disconnect"),
                    // Only a session that is online, and only by the side that sells in its zone.
                    visible: session.manageable,
                    dialog: (state) => <DisconnectDialog session={session} {...state} />,
                },
            ]}
        />
    );
};

export const HotspotSessionColumns: ColumnDef<HotspotSessionRow>[] = [
    {
        id: "code",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.code" />,
        cell: ({ row }) => <SessionCode session={row.original} />,
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "zone",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.zone" />,
        cell: ({ row }) => <SessionZone session={row.original} />,
        enableSorting: false,
    },
    {
        id: "package",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.package" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{row.original.voucher?.package ?? ""}</span>,
        enableSorting: false,
    },
    {
        id: "device",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.device" />,
        cell: ({ row }) =>
            row.original.mac ? <span className="whitespace-nowrap font-mono text-xs">{row.original.mac}</span> : <Empty />,
        enableSorting: false,
    },
    {
        id: "ip",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.ip" />,
        cell: ({ row }) =>
            row.original.ip ? <span className="whitespace-nowrap font-mono text-xs">{row.original.ip}</span> : <Empty />,
        enableSorting: false,
    },
    {
        id: "state",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.state" />,
        cell: ({ row }) => <SessionState session={row.original} />,
        enableSorting: false,
    },
    {
        id: "duration",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.duration" />,
        cell: ({ row }) => <SessionDuration session={row.original} />,
        enableSorting: false,
    },
    {
        id: "time_left",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.time_left" />,
        cell: ({ row }) => <SessionTimeLeft session={row.original} />,
        enableSorting: false,
    },
    {
        id: "data",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.session.columns.data" />,
        cell: ({ row }) => <SessionData session={row.original} />,
        enableSorting: false,
    },
    {
        id: "actions",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} className="flex justify-end capitalize mr-3" title="common.actions" />
        ),
        cell: ({ row }) => <SessionActions session={row.original} />,
    },
];
