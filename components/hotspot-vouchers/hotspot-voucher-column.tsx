"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Ban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowDialogState } from "@/components/data-table/row-actions/row-actions";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import { MyDialog } from "@/components/my-dialog";
import { formatDateTime } from "@/components/monitoring/monitoring-format";
import type { HotspotVoucherRow, HotspotVoucherStatus } from "@/components/hotspot-vouchers/hotspot-voucher-type";

const STATUS_BADGE: Record<HotspotVoucherStatus, MyBadgeType> = {
    unused: "info",
    in_use: "success",
    finished: "closed",
    cancelled: "decline",
};

const VoucherCode: FC<{ voucher: HotspotVoucherRow }> = ({ voucher }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col whitespace-nowrap">
            <span className="font-mono font-medium">{voucher.code}</span>
            {voucher.status === "unused" && !voucher.on_router && (
                <span className="theme-tone-warning text-xs">{t("hotspot.voucher.not_on_router")}</span>
            )}
        </div>
    );
};

const VoucherPackage: FC<{ voucher: HotspotVoucherRow }> = ({ voucher }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col whitespace-nowrap">
            <span>{voucher.package?.name ?? ""}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
                {t(`hotspot.package.validity.${voucher.validity_unit}`, { count: voucher.validity_value })}
            </span>
        </div>
    );
};

const VoucherStatus: FC<{ voucher: HotspotVoucherRow }> = ({ voucher }) => {
    const { t } = useTranslation();

    return (
        <MyBadge type={STATUS_BADGE[voucher.status]} variant="soft" size="sm">
            {t(`hotspot.voucher.status.${voucher.status}`)}
        </MyBadge>
    );
};

/** How the voucher was sold, and by whom when a reseller sells in the zone. */
const VoucherSoldBy: FC<{ voucher: HotspotVoucherRow }> = ({ voucher }) => {
    const { t } = useTranslation();
    const how = voucher.batch
        ? t("hotspot.voucher.channel.card_batch", { number: voucher.batch.number })
        : t(`hotspot.voucher.channel.${voucher.channel}`);

    return (
        <div className="flex flex-col whitespace-nowrap">
            <span>{how}</span>
            {(voucher.reseller || voucher.phone) && (
                <span className="text-xs text-muted-foreground">{voucher.reseller?.name ?? voucher.phone}</span>
            )}
        </div>
    );
};

const VoucherTime: FC<{ value?: string | null; empty: string }> = ({ value, empty }) => {
    const { t } = useTranslation();

    return value ? (
        <span className="whitespace-nowrap tabular-nums">{formatDateTime(value)}</span>
    ) : (
        <span className="whitespace-nowrap text-muted-foreground">{t(empty)}</span>
    );
};

const CancelVoucherDialog: FC<{ voucher: HotspotVoucherRow } & RowDialogState> = ({ voucher, open, onOpenChange }) => {
    const { mutateAsync: cancel } = useApiMutation({
        url: `/hotspot-vouchers/${voucher.id}/cancel`,
        method: "POST",
        invalidateKeys: "hotspot-vouchers",
        successMessage: "hotspot.voucher.cancel.done",
    });

    return (
        <MyDialog
            size="sm"
            variant="destructive"
            title="hotspot.voucher.cancel.title"
            titleValues={{ code: voucher.code }}
            description="hotspot.voucher.cancel.confirmation"
            confirmText="hotspot.voucher.cancel.action"
            open={open}
            onOpenChange={onOpenChange}
            onConfirm={async () => {
                await cancel(undefined);
            }}
        />
    );
};

const VoucherActions: FC<{ voucher: HotspotVoucherRow }> = ({ voucher }) => {
    const { hasPermission } = usePermissions();

    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "cancel",
                    label: "hotspot.voucher.cancel.action",
                    icon: Ban,
                    danger: true,
                    permitted: hasPermission("hotspot-vouchers.cancel"),
                    // Only an unused voucher, and only by the side that sells in its zone.
                    visible: voucher.status === "unused" && voucher.manageable,
                    dialog: (state) => <CancelVoucherDialog voucher={voucher} {...state} />,
                },
            ]}
        />
    );
};

export const HotspotVoucherColumns: ColumnDef<HotspotVoucherRow>[] = [
    {
        accessorKey: "code",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.code" />,
        cell: ({ row }) => <VoucherCode voucher={row.original} />,
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "package",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.package" />,
        cell: ({ row }) => <VoucherPackage voucher={row.original} />,
        enableSorting: false,
    },
    {
        id: "zone",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.zone" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{row.original.zone?.name ?? ""}</span>,
        enableSorting: false,
    },
    {
        id: "status",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.status" />,
        cell: ({ row }) => <VoucherStatus voucher={row.original} />,
        enableSorting: false,
    },
    {
        id: "sold_by",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.sold_by" />,
        cell: ({ row }) => <VoucherSoldBy voucher={row.original} />,
        enableSorting: false,
    },
    {
        id: "first_login",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.first_login" />,
        cell: ({ row }) => <VoucherTime value={row.original.first_login_at} empty="hotspot.voucher.not_yet" />,
        enableSorting: false,
    },
    {
        id: "ends",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.ends" />,
        cell: ({ row }) => <VoucherTime value={row.original.ends_at} empty="hotspot.voucher.not_started" />,
        enableSorting: false,
    },
    {
        id: "device",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.device" />,
        cell: ({ row }) =>
            row.original.mac ? (
                <span className="whitespace-nowrap font-mono text-xs">{row.original.mac}</span>
            ) : (
                <span className="text-muted-foreground">—</span>
            ),
        enableSorting: false,
    },
    {
        id: "actions",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} className="flex justify-end capitalize mr-3" title="common.actions" />
        ),
        cell: ({ row }) => <VoucherActions voucher={row.original} />,
    },
];
