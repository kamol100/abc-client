"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import MyBadge from "@/components/my-badge";
import { toNumber } from "@/lib/helper/helper";
import { ResellerRow } from "@/components/resellers/reseller-type";
import ResellerRowActions from "@/components/resellers/reseller-row-actions";
import DisplayCount from "../display-count";

export function useResellerColumns(): ColumnDef<ResellerRow>[] {
    const { t } = useTranslation();

    return [
        {
            accessorKey: "name",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="reseller.table.name" />
            ),
            cell: ({ row }) => (
                <div className="capitalize font-medium">{row.original.name}</div>
            ),
            enableSorting: false,
            enableHiding: false,
        },
        {
            id: "username",
            accessorKey: "user.username",
            header: ({ column }) => (
                <DataTableColumnHeader
                    column={column}
                    title="reseller.table.username"
                />
            ),
            cell: ({ row }) => <div>{row.original.user?.username ?? "-"}</div>,
            enableSorting: false,
        },
        {
            accessorKey: "phone",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="reseller.table.phone" />
            ),
            cell: ({ row }) => <div>{row.original.phone ?? "-"}</div>,
            enableSorting: false,
        },
        {
            id: "clients",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="reseller.table.clients" />
            ),
            cell: ({ row }) => (
                <div className="flex flex-wrap items-center gap-1">
                    <MyBadge type="success" variant="soft" size="sm" icon={false}>
                        {t("common.active")} {row.original.active_clients ?? 0}
                    </MyBadge>
                    <MyBadge type="error" variant="soft" size="sm" icon={false}>
                        {t("common.inactive")} {row.original.inactive_clients ?? 0}
                    </MyBadge>
                </div>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "wallet.balance",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="wallet.balance.label" />
            ),
            cell: ({ row }) => <div>{<DisplayCount amount={toNumber(row.original.wallet?.balance)} formatCurrency />}</div>,
            enableSorting: false,
        },
        {
            // Bought from the platform, not from the company: shown here, recharged there.
            accessorKey: "wallet.sms_balance",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="wallet.sms_balance.label" />
            ),
            cell: ({ row }) => <div>{<DisplayCount amount={toNumber(row.original.wallet?.sms_balance)} formatCurrency />}</div>,
            enableSorting: false,
        },
        {
            accessorKey: "prefix",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="reseller.table.prefix" />
            ),
            cell: ({ row }) => <div>{row.original.prefix ?? "-"}</div>,
            enableSorting: false,
        },
        {
            accessorKey: "status",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="common.status" />
            ),
            cell: ({ row }) => {
                const status = Number(row.original.status ?? 0) as 0 | 1;
                return (
                    <MyBadge type={status === 1 ? "success" : "error"}>
                        {status === 1 ? t("common.active") : t("common.inactive")}
                    </MyBadge>
                );
            },
            enableSorting: false,
        },
        {
            id: "actions",
            header: ({ column }) => (
                <DataTableColumnHeader
                    column={column}
                    className="flex justify-end capitalize mr-3"
                    title="common.actions"
                />
            ),
            cell: ({ row }) => {
                return (
                    <div className="flex items-center justify-end mr-3">
                        <ResellerRowActions row={row} />
                    </div>
                );
            },
            enableSorting: false,
        },
    ];
}
