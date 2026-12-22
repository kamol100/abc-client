"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Printer, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import DisplayCount from "@/components/display-count";
import { formatDateTime } from "@/components/monitoring/monitoring-format";
import HotspotVoucherPrintDialog from "@/components/hotspot-vouchers/hotspot-voucher-print-dialog";
import type { HotspotVoucherBatchRow } from "@/components/hotspot-vouchers/hotspot-voucher-type";

const BatchName: FC<{ batch: HotspotVoucherBatchRow }> = ({ batch }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col whitespace-nowrap">
            <span className="font-medium">{t("hotspot.voucher.batch.name", { number: batch.number })}</span>
            <span className="text-xs text-muted-foreground">{batch.zone?.name ?? ""}</span>
        </div>
    );
};

/** How many cards of the batch are still unsold, and how many of those the router does not know. */
const BatchLeft: FC<{ batch: HotspotVoucherBatchRow }> = ({ batch }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col whitespace-nowrap tabular-nums">
            <span>{t("hotspot.voucher.batch.left", { unused: batch.unused, quantity: batch.quantity })}</span>
            {batch.not_on_router > 0 && (
                <span className="theme-tone-warning text-xs">{t("hotspot.voucher.batch.not_on_router", { count: batch.not_on_router })}</span>
            )}
        </div>
    );
};

/** Who answers for the cards: the reseller of the zone, or the staff member who holds them. */
const BatchHolder: FC<{ batch: HotspotVoucherBatchRow }> = ({ batch }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col whitespace-nowrap">
            <span>{batch.reseller?.name ?? batch.holder?.name ?? ""}</span>
            <span className="text-xs text-muted-foreground">
                {t(batch.reseller ? "hotspot.zone.owner.reseller" : "hotspot.voucher.batch.holder.staff")}
            </span>
        </div>
    );
};

const BatchActions: FC<{ batch: HotspotVoucherBatchRow }> = ({ batch }) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { mutate: push, isPending } = useApiMutation<{ data?: HotspotVoucherBatchRow }>({
        url: `/hotspot-voucher-batches/${batch.id}/push`,
        method: "POST",
        invalidateKeys: "hotspot-vouchers",
        onSuccess: (response) => {
            const error = response?.data?.push_error;
            if (error) {
                toast.warning(t("hotspot.voucher.batch.push_warning", { error }));
            } else {
                toast.success(t("hotspot.voucher.batch.push_done"));
            }
        },
    });

    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "push",
                    label: "hotspot.voucher.batch.push",
                    icon: RefreshCw,
                    permitted: hasPermission("hotspot-vouchers.create"),
                    visible: batch.not_on_router > 0 && batch.manageable,
                    loading: isPending,
                    disabled: isPending,
                    onSelect: () => push(undefined),
                },
                {
                    key: "print",
                    label: "hotspot.voucher.card.title",
                    icon: Printer,
                    visible: batch.unused > 0,
                    dialog: (state) => <HotspotVoucherPrintDialog batchId={batch.id} {...state} />,
                },
            ]}
        />
    );
};

export const HotspotVoucherBatchColumns: ColumnDef<HotspotVoucherBatchRow>[] = [
    {
        accessorKey: "number",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.batch.columns.batch" />,
        cell: ({ row }) => <BatchName batch={row.original} />,
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "package",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.package" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{row.original.package?.name ?? ""}</span>,
        enableSorting: false,
    },
    {
        id: "left",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.batch.columns.left" />,
        cell: ({ row }) => <BatchLeft batch={row.original} />,
        enableSorting: false,
    },
    {
        accessorKey: "total",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.batch.columns.total" />,
        cell: ({ row }) => <DisplayCount amount={row.original.total} formatCurrency />,
        enableSorting: false,
    },
    {
        accessorKey: "wallet_charge",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.batch.columns.wallet_charge" />,
        cell: ({ row }) =>
            row.original.wallet_charge > 0 ? (
                <DisplayCount amount={row.original.wallet_charge} formatCurrency />
            ) : (
                <span className="text-muted-foreground">—</span>
            ),
        enableSorting: false,
    },
    {
        id: "holder",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.batch.columns.holder" />,
        cell: ({ row }) => <BatchHolder batch={row.original} />,
        enableSorting: false,
    },
    {
        accessorKey: "created_at",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.batch.columns.made" />,
        cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(row.original.created_at)}</span>,
        enableSorting: false,
    },
    {
        id: "actions",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} className="flex justify-end capitalize mr-3" title="common.actions" />
        ),
        cell: ({ row }) => <BatchActions batch={row.original} />,
    },
];
