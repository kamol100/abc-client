"use client";

import { FC } from "react";
import { Edit, Eye } from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import { usePermissions } from "@/context/app-provider";
import { cellIndex, toNumber } from "@/lib/helper/helper";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { MyDialog } from "@/components/my-dialog";
import FundTransactionTable from "@/components/fund-transactions/fund-transaction-table";
import FundForm from "./fund-form";
import { FundRow } from "./fund-type";
import DisplayCount from "../display-count";
import MyBadge from "../my-badge";

type GetPagination = () => Pagination | undefined;

/** A fund row's actions (⚙ → Row actions on the funds list). */
const FundActionsCell: FC<{ fund: FundRow }> = ({ fund }) => {
  const { hasPermission } = usePermissions();

  const actions: RowAction[] = [
    {
      key: "edit",
      label: "fund.edit_title",
      icon: Edit,
      permitted: hasPermission("funds.edit"),
      dialog: (state) => (
        <FundForm
          mode="edit"
          data={{ id: fund.id }}
          api="/funds"
          method="PUT"
          {...state}
        />
      ),
    },
    {
      key: "view",
      label: "common.view",
      icon: Eye,
      permitted: hasPermission("fund-transactions.show"),
      dialog: (state) => (
        <MyDialog
          {...state}
          size="5xl"
          title="fund_transaction.title_plural"
        >
          <FundTransactionTable
            apiUrl={`fund-transactions/${fund.id}`}
            queryKey={`fund-transactions-${fund.id}`}
            includeFundFilter={false}
            showFundColumn={false}
            minimalToolbar
            fund={{
              id: fund.id,
              name: fund.name,
              balance: fund.balance,
            }}
          />
        </MyDialog>
      ),
    },
    deleteRowAction({
      api_url: `/funds/${fund.id}`,
      keys: "funds",
      confirmMessage: "fund.delete_confirmation",
      permitted: hasPermission("funds.delete"),
      visible: fund.deletable > 0,
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" empty={null} className="mr-2" />;
};

export const getFundColumns = (
  getPagination: GetPagination
): ColumnDef<FundRow>[] => [
    {
      id: "sl",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.sl" />
      ),
      cell: ({ row }) => (
        <div className="font-medium">{cellIndex(row.index, getPagination())}</div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "short_name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.short_name.label" />
      ),
      cell: ({ row }) => <span>{row.original.short_name ?? "—"}</span>,
      enableSorting: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.name.label" />
      ),
      cell: ({ row }) => <span className="capitalize">{row.original.name}</span>,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "staff.name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.staff.label" />
      ),
      cell: ({ row }) => <span>{row.original.staff?.name ?? "—"}</span>,
      enableSorting: false,
    },
    {
      accessorKey: "account_number",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.account_number.label" />
      ),
      cell: ({ row }) => <span>{row.original.account_number ?? "—"}</span>,
      enableSorting: false,
    },
    {
      accessorKey: "balance",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.balance.label" />
      ),
      cell: ({ row }) => (
        <MyBadge icon={false} variant="outline" type="success">
          <DisplayCount amount={toNumber(row.original.balance)} formatCurrency />
        </MyBadge>
      ),
      enableSorting: false,
    },
    {
      // Money paid into the fund today (not transfers from other funds), from the API.
      accessorKey: "today_collection",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.today_collection.label" />
      ),
      cell: ({ row }) => (
        <MyBadge icon={false} variant="outline" type="info">
          <DisplayCount amount={toNumber(row.original.today_collection)} formatCurrency />
        </MyBadge>
      ),
      enableSorting: false,
    },
    {
      // Money paid into the fund from the 1st of this month to today (not transfers), from the API.
      accessorKey: "this_month_collection",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund.this_month_collection.label" />
      ),
      cell: ({ row }) => (
        <MyBadge icon={false} variant="outline" type="info">
          <DisplayCount amount={toNumber(row.original.this_month_collection)} formatCurrency />
        </MyBadge>
      ),
      enableSorting: false,
    },
    {
      id: "actions",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="common.actions"
          className="flex justify-end mr-2"
        />
      ),
      cell: ({ row }) => <FundActionsCell fund={row.original} />,
      enableSorting: false,
      enableHiding: false,
    },
  ];
