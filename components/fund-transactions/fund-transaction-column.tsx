"use client";

import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ColumnDef } from "@tanstack/react-table";
import { usePermissions } from "@/context/app-provider";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Badge } from "@/components/ui/badge";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { chainDeleteRowAction } from "@/components/wallets/chain-delete-row-action";
import { ExpenseTransactionDeleteModal } from "@/components/fund-transactions/expense-transaction-delete-modal";
import {
  TransferBracket,
  TransferPairLine,
  transferNeighbor,
  type TransferNeighbor,
} from "@/components/fund-transactions/fund-transfer-link";
import { FundTransactionRow } from "@/components/fund-transactions/fund-transaction-type";
import DisplayCount from "../display-count";

const TYPE_BADGE_STYLES: Record<string, string> = {
  deposit: "theme-badge-success",
  transfer: "theme-badge-warning",
  withdraw: "theme-badge-danger",
  expense: "theme-badge-danger",
  salary: "theme-badge-danger",
};

const TYPE_AMOUNT_STYLES: Record<string, string> = {
  deposit: "theme-tone-success",
  transfer: "theme-tone-warning",
  withdraw: "theme-tone-danger",
  expense: "theme-tone-danger",
  salary: "theme-tone-danger",
};

/**
 * A fund transaction row's actions (⚙ → Row actions on the fund transactions list).
 * One delete per row: the payment chain, the expense choice, or the plain confirmation.
 */
const FundTransactionActions = ({ row }: { row: FundTransactionRow }) => {
  const { hasPermission } = usePermissions();
  const canDelete = hasPermission("fund-transactions.delete");
  const api = `/fund-transactions/${row.id}`;
  const linked = row.linked;

  let deleteAction: RowAction;
  if (linked) {
    // A row written for a payment takes the payment with it: that needs payments.delete too.
    deleteAction = chainDeleteRowAction({
      api_url: api,
      linked,
      permitted: canDelete && hasPermission("payments.delete"),
    });
  } else if (row.transaction_type === "expense") {
    deleteAction = {
      key: "delete",
      label: "common.delete",
      icon: Trash2,
      danger: true,
      permitted: canDelete,
      dialog: (state) => <ExpenseTransactionDeleteModal api_url={api} {...state} />,
    };
  } else {
    deleteAction = deleteRowAction({
      api_url: api,
      keys: "fund-transactions,funds",
      confirmMessage: "fund_transaction.delete_confirmation",
      permitted: canDelete,
    });
  }

  return <RowActions actions={[deleteAction]} defaultStyle="icons" empty="—" className="mr-2" />;
};

const TransactionTypeCell = ({
  row,
  neighbor,
}: {
  row: FundTransactionRow;
  neighbor: TransferNeighbor;
}) => {
  const { t } = useTranslation();
  const transactionType = row.transaction_type;
  const key = `fund_transaction.transaction_type.options.${transactionType}`;
  return (
    <>
      <Badge className={cn(TYPE_BADGE_STYLES[transactionType])}>
        {t(key)}
      </Badge>
      {/* The bracket shows the other row when it is right next to this one. */}
      {row.transfer_pair && !neighbor && <TransferPairLine pair={row.transfer_pair} />}
    </>
  );
};

export const getFundTransactionColumns = (
  showFundColumn = true
): ColumnDef<FundTransactionRow>[] => {
  const columns: ColumnDef<FundTransactionRow>[] = [
    {
      // The bracket joining the two rows of a fund transfer.
      id: "transfer_link",
      header: () => null,
      cell: ({ row, table }) => (
        <TransferBracket
          neighbor={transferNeighbor(row, table)}
          direction={row.original.transfer_pair?.direction}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      meta: { className: "relative w-6 min-w-6 p-0" },
    },
    {
      accessorKey: "tns_id",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund_transaction.tns_id.label" />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap font-medium text-sm">{row.original.tns_id ?? "—"}</span>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="fund_transaction.created_at.label"
        />
      ),
      cell: ({ row }) => <span>{row.original.created_at ?? "—"}</span>,
      enableSorting: false,
      enableHiding: false,
    },
  ];

  if (showFundColumn) {
    columns.push({
      accessorKey: "fund.name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund_transaction.fund.label" />
      ),
      cell: ({ row }) => <span>{row.original.fund?.name ?? "—"}</span>,
      enableSorting: false,
    });
  }

  columns.push(
    {
      accessorKey: "transaction_type",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="fund_transaction.transaction_type.label"
        />
      ),
      cell: ({ row, table }) => (
        <TransactionTypeCell row={row.original} neighbor={transferNeighbor(row, table)} />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "amount",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund_transaction.amount.label" />
      ),
      cell: ({ row }) => (
        <span className={cn("font-semibold", TYPE_AMOUNT_STYLES[row.original.transaction_type])}>
          <DisplayCount amount={toNumber(row.original.amount)} formatCurrency />
        </span>
      ),
      enableSorting: false,
    },
    {
      id: "transaction_by",
      accessorKey: "transaction_by.name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund_transaction.transaction_by.label" />
      ),
      cell: ({ row }) => <span>{row.original.transaction_by?.name ?? "—"}</span>,
      enableSorting: false,
    },
    {
      accessorKey: "note",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="fund_transaction.note.label" />
      ),
      cell: ({ row }) => <span>{row.original.note ?? "—"}</span>,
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
      cell: ({ row }) => <FundTransactionActions row={row.original} />,
      enableSorting: false,
      enableHiding: false,
    }
  );

  return columns;
};
