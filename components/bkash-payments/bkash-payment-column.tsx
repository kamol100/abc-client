"use client";

import { ColumnDef } from "@tanstack/react-table";
import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { useBkashPaymentRetry } from "@/components/bkash-payments/bkash-payment-retry";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import {
  canDeleteBkashPayment,
  canRetryBkashPayment,
  type BkashPaymentRow,
  type BkashPaymentStatus,
} from "@/components/bkash-payments/bkash-payment-type";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<BkashPaymentStatus, string> = {
  created: "bg-muted text-muted-foreground hover:bg-muted",
  completed: "bg-amber-500/15 text-amber-600 hover:bg-amber-500/15 dark:text-amber-400",
  recorded: "bg-green-500/15 text-green-600 hover:bg-green-500/15 dark:text-green-400",
  failed: "bg-red-500/15 text-red-600 hover:bg-red-500/15 dark:text-red-400",
  cancelled: "bg-muted text-muted-foreground hover:bg-muted",
  expired: "bg-muted text-muted-foreground hover:bg-muted",
  needs_review: "bg-red-500/15 text-red-600 hover:bg-red-500/15 dark:text-red-400",
};

function StatusBadge({ status }: { status: BkashPaymentStatus }) {
  const { t } = useTranslation();
  return <Badge className={cn("whitespace-nowrap", STATUS_STYLES[status])}>{t(`bkash_payment.status.${status}`)}</Badge>;
}

/**
 * Who paid: the client (with its PPPoE name), else the reseller (a wallet recharge from the
 * reseller's panel, marked "(Reseller)", with the bKash number it paid from), else just that number.
 */
export function PayerCell({ payment }: { payment: BkashPaymentRow }) {
  const { t } = useTranslation();
  const { client, reseller, payer_account: phone } = payment;
  const name = client ? client.name ?? phone : reseller?.name ?? phone;
  const detail = client ? client.pppoe_username : reseller?.name ? phone : null;
  const isReseller = !client && !!reseller?.name;

  return (
    <div className="flex flex-col">
      <span className="whitespace-nowrap">
        {name ?? "—"}
        {isReseller ? (
          <span className="ml-1 text-muted-foreground">({t("payment.reseller.label")})</span>
        ) : null}
      </span>
      {detail ? <span className="text-xs text-muted-foreground">{detail}</span> : null}
    </div>
  );
}

function PurposeLabel({ purpose }: { purpose: BkashPaymentRow["purpose"] }) {
  const { t } = useTranslation();
  return <span>{t(`bkash_payment.purpose.${purpose}`)}</span>;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

type BkashPaymentActionsProps = {
  payment: BkashPaymentRow;
  canRetry: boolean;
  canDelete: boolean;
};

/** A bKash payment row's actions (⚙ → Row actions on the bKash payments list). */
function BkashPaymentActions({ payment, canRetry, canDelete }: BkashPaymentActionsProps) {
  const { retry, isPending } = useBkashPaymentRetry(payment.id);

  const actions: RowAction[] = [
    {
      key: "retry",
      label: "bkash_payment.retry",
      icon: RotateCw,
      showLabel: true,
      permitted: canRetry,
      visible: canRetryBkashPayment(payment),
      loading: isPending,
      disabled: isPending,
      onSelect: retry,
    },
    deleteRowAction({
      api_url: `/bkash-payments/${payment.id}`,
      keys: "bkash-payments",
      confirmMessage: "bkash_payment.delete_confirmation",
      message: "bkash_payment.delete_success",
      permitted: canDelete,
      visible: canDeleteBkashPayment(payment),
    }),
  ];

  // The cell keeps its width whether or not the button shows, so rows do not shift.
  return <RowActions actions={actions} defaultStyle="icons" empty={null} className="mr-3 min-h-8 md:min-w-32" />;
}

export const BkashPaymentColumns = (canRetry: boolean, canDelete = false): ColumnDef<BkashPaymentRow>[] => [
  {
    accessorKey: "payment_id",
    header: ({ column }) => <DataTableColumnHeader column={column} title="bkash_payment.payment_id" />,
    cell: ({ row }) => (
      <div className="flex flex-col">
        <span className="font-mono text-xs">{row.original.payment_id}</span>
        {row.original.provider === "paystation" ? (
          <span className="text-xs text-muted-foreground">
            PayStation{row.original.payment_method ? ` · ${row.original.payment_method}` : ""}
          </span>
        ) : null}
        {row.original.trx_id ? (
          <span className="font-mono text-xs text-muted-foreground">{row.original.trx_id}</span>
        ) : null}
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "payer",
    header: ({ column }) => <DataTableColumnHeader column={column} title="bkash_payment.payer" />,
    cell: ({ row }) => <PayerCell payment={row.original} />,
    enableSorting: false,
  },
  {
    accessorKey: "purpose",
    header: ({ column }) => <DataTableColumnHeader column={column} title="bkash_payment.purpose.label" />,
    cell: ({ row }) => <PurposeLabel purpose={row.original.purpose} />,
    enableSorting: false,
  },
  {
    accessorKey: "amount",
    header: ({ column }) => <DataTableColumnHeader column={column} title="bkash_payment.amount" />,
    cell: ({ row }) => (
      <span className="tabular-nums">{formatMoney(row.original.paid_amount ?? row.original.amount, 2)}</span>
    ),
    enableSorting: false,
  },
  {
    accessorKey: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="bkash_payment.status.label" />,
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
    enableSorting: false,
  },
  {
    id: "note",
    header: ({ column }) => <DataTableColumnHeader column={column} title="bkash_payment.note" />,
    cell: ({ row }) => (
      <span className="block max-w-xs whitespace-normal text-xs text-muted-foreground">
        {row.original.error ?? row.original.note ?? ""}
      </span>
    ),
    enableSorting: false,
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="bkash_payment.created_at" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-xs">{formatDateTime(row.original.created_at)}</span>,
    enableSorting: false,
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} className="mr-3 flex justify-end capitalize" title="common.actions" />
    ),
    cell: ({ row }) => (
      <BkashPaymentActions payment={row.original} canRetry={canRetry} canDelete={canDelete} />
    ),
  },
];
