"use client";

import { FC } from "react";
import { Eye, Plus } from "lucide-react";
import { ColumnDef } from "@tanstack/react-table";
import { usePermissions } from "@/context/app-provider";
import { toNumber } from "@/lib/helper/helper";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import DisplayCount from "@/components/display-count";
import { TransactionModal } from "@/components/wallets/transaction-modal";
import { ClientWalletRechargeDialog } from "@/components/wallets/wallet-transaction";
import { ClientWalletRow } from "@/components/wallets/wallet-type";

/** A client wallet row's actions (⚙ → Row actions on the client wallets list). */
const ClientWalletActionsCell: FC<{ wallet: ClientWalletRow }> = ({ wallet }) => {
  const { hasPermission } = usePermissions();

  const canAccessWallets = hasPermission("wallets.access");
  const walletId = wallet.id;
  const clientUuid = wallet.client?.uuid;

  if (!canAccessWallets || !walletId) {
    return null;
  }

  const actions: RowAction[] = [
    {
      key: "recharge",
      label: "wallet.recharge_action",
      icon: Plus,
      dialog: (state) => (
        <ClientWalletRechargeDialog
          clientUuid={clientUuid as string}
          client={wallet.client}
          {...state}
        />
      ),
    },
    {
      key: "view",
      label: "common.view",
      icon: Eye,
      dialog: (state) => <TransactionModal walletId={walletId} {...state} />,
    },
  ];

  return <RowActions actions={actions} defaultStyle="icons" className="mr-2" />;
};

export const ClientWalletColumns: ColumnDef<ClientWalletRow>[] = [
  {
    accessorKey: "client.name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="wallet.client.label" />
    ),
    cell: ({ row }) => <span className="capitalize">{row.original.client?.name ?? "—"}</span>,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "balance",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="wallet.balance.label" />
    ),
    cell: ({ row }) => (
      <span className="font-semibold text-primary">
        <DisplayCount amount={toNumber(row.original.balance)} formatCurrency />
      </span>
    ),
    enableSorting: false,
  },
  {
    accessorKey: "termination_date",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="wallet.termination_date.label" />
    ),
    cell: ({ row }) => <span>{row.original.client?.termination_date ?? "—"}</span>,
    enableSorting: false,
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="wallet.created_at.label" />
    ),
    cell: ({ row }) => <span>{row.original.created_at ?? "—"}</span>,
    enableSorting: false,
  },
  {
    accessorKey: "note",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="wallet.note.label" />
    ),
    cell: ({ row }) => <p className="line-clamp-1">{row.original.note ?? "—"}</p>,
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
    cell: ({ row }) => <ClientWalletActionsCell wallet={row.original} />,
    enableSorting: false,
    enableHiding: false,
  },
];
