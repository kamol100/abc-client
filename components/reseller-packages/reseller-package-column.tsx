"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { formatMoney } from "@/lib/helper/helper";
import ResellerPackageRowActions from "@/components/reseller-packages/reseller-package-row-actions";
import { ResellerPackageRow } from "@/components/reseller-packages/reseller-package-type";
import { useProfile } from "@/context/app-provider";
import MyBadge from "@/components/my-badge";

export function useResellerPackageColumns(): ColumnDef<ResellerPackageRow>[] {
  const { profile } = useProfile();
  const { t } = useTranslation();
  const isReseller = !!profile?.reseller;

  return useMemo(() => [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="package.table.name" />
      ),
      cell: ({ row }) => (
        <div className="font-medium">{row.original.name}</div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    // A reseller only sees its own packages, so the column is for the company's view.
    ...(isReseller
      ? []
      : [
        {
          id: "reseller",
          header: ({ column }) => (
            <DataTableColumnHeader
              column={column}
              title="package.table.reseller"
            />
          ),
          cell: ({ row }) => (
            <div className="whitespace-nowrap">
              {row.original.reseller?.name || "-"}
            </div>
          ),
          enableSorting: false,
        } satisfies ColumnDef<ResellerPackageRow>,
      ]),
    {
      accessorKey: "mikrotik_profile",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="package.table.mikrotik_profile"
        />
      ),
      cell: ({ row }) => <div>{row.original.mikrotik_profile ?? "-"}</div>,
      enableSorting: false,
    },
    {
      accessorKey: "bandwidth",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="package.table.bandwidth"
        />
      ),
      cell: ({ row }) => <div>{row.original.bandwidth ?? "-"}</div>,
      enableSorting: false,
    },
    {
      // The company's view of a reseller package: "Price" is what the company charges the reseller.
      accessorKey: "price",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="package.table.price" />
      ),
      cell: ({ row }) => <div>{formatMoney(row.original.buying_price)}</div>,
      enableSorting: false,
    },
    ...(isReseller
      ? [
        {
          accessorKey: "buying_price",
          header: ({ column }) => (
            <DataTableColumnHeader
              column={column}
              title="package.table.buying_price"
            />
          ),
          cell: ({ row }) => (
            <div>{formatMoney(row.original.buying_price)}</div>
          ),
          enableSorting: false,
        } satisfies ColumnDef<ResellerPackageRow>,
      ]
      : []),
    {
      id: "clients",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="package.table.clients" />
      ),
      cell: ({ row }) => {
        const active = row.original.active_clients ?? 0;
        const inactive = row.original.inactive_clients ?? 0;

        return (
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="min-w-6 font-medium tabular-nums">
              {active + inactive}
            </span>
            <MyBadge type="success" variant="soft" size="sm" icon={false}>
              {t("common.active")} {active}
            </MyBadge>
            <MyBadge type="error" variant="soft" size="sm" icon={false}>
              {t("common.inactive")} {inactive}
            </MyBadge>
          </div>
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
      cell: ({ row }) => <ResellerPackageRowActions row={row} />,
      enableSorting: false,
    },
  ], [isReseller, t]);
}
