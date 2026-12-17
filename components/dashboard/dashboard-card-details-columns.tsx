"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import {
  CollectionClientCell,
  DashboardStaffCollectionColumns,
} from "@/components/dashboard/dashboard-staff-collection-columns";
import type {
  DashboardInvoiceDetail,
  DashboardResellerCollectionDetail,
  DashboardStaffCollectionDetail,
} from "@/components/dashboard/dashboard-type";
import DisplayCount from "@/components/display-count";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import { toNumber } from "@/lib/helper/helper";

const plain = (value: string | null | undefined) => value?.trim() || "—";

function AmountCell({ amount }: { amount: number | string }) {
  return (
    <span className="font-semibold text-primary">
      <DisplayCount amount={toNumber(amount)} formatCurrency />
    </span>
  );
}

const STATUS: Record<string, { key: string; type: MyBadgeType }> = {
  paid: { key: "invoice.status.paid", type: "success" },
  due: { key: "invoice.status.due", type: "error" },
  partial: { key: "invoice.status.partial_paid", type: "warning" },
  partial_paid: { key: "invoice.status.partial_paid", type: "warning" },
};

function InvoiceStatusCell({ status }: { status?: string | null }) {
  const { t } = useTranslation();
  const known = status ? STATUS[status] : undefined;
  if (!known) return <span className="text-sm">{plain(status)}</span>;
  return (
    <MyBadge type={known.type} variant="soft" size="sm" icon={false}>
      {t(known.key)}
    </MyBadge>
  );
}

/** The invoice and invoice due card lists. */
export const DashboardInvoiceDetailColumns: ColumnDef<DashboardInvoiceDetail>[] = [
  {
    id: "invoice_id",
    accessorFn: (row) => row.trackID ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.invoice_id" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm font-medium">{plain(row.original.trackID)}</span>,
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "client",
    accessorFn: (row) => row.client?.name ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.client" />,
    cell: ({ row }) => <CollectionClientCell client={row.original.client} />,
    enableSorting: false,
  },
  {
    id: "invoice_type",
    accessorFn: (row) => row.invoice_type?.name ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.type" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm capitalize">{plain(row.original.invoice_type?.name)}</span>,
    enableSorting: false,
  },
  {
    accessorKey: "create_date",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.create_date" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm">{plain(row.original.create_date)}</span>,
    enableSorting: false,
  },
  {
    accessorKey: "due_date",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.due_date" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm">{plain(row.original.due_date)}</span>,
    enableSorting: false,
  },
  {
    accessorKey: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="common.status" />,
    cell: ({ row }) => <InvoiceStatusCell status={row.original.status} />,
    enableSorting: false,
  },
  {
    accessorKey: "amount",
    header: ({ column }) => <DataTableColumnHeader column={column} title="payment.amount.label" />,
    cell: ({ row }) => <AmountCell amount={row.original.amount} />,
    enableSorting: false,
    enableHiding: false,
  },
];

/**
 * The invoice due card list: the invoice columns, plus what is still to collect on each bill.
 * A part paid bill counts with what is left, so this column adds up to the list total.
 */
export const DashboardInvoiceDueDetailColumns: ColumnDef<DashboardInvoiceDetail>[] = [
  ...DashboardInvoiceDetailColumns,
  {
    accessorKey: "due",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.reports.due" />,
    cell: ({ row }) => (
      <span className="font-semibold text-destructive">
        <DisplayCount amount={toNumber(row.original.due ?? row.original.amount)} formatCurrency />
      </span>
    ),
    enableSorting: false,
    enableHiding: false,
  },
];

const collectedBy: ColumnDef<DashboardStaffCollectionDetail> = {
  id: "collected_by",
  accessorFn: (row) => row.collected_by?.name ?? "",
  header: ({ column }) => <DataTableColumnHeader column={column} title="dashboard.card_details.collected_by" />,
  cell: ({ row }) => <span className="whitespace-nowrap text-sm">{plain(row.original.collected_by?.name)}</span>,
  enableSorting: false,
};

/** The invoice paid card list: the staff collection columns, plus who collected each payment. */
export const DashboardInvoicePaidDetailColumns: ColumnDef<DashboardStaffCollectionDetail>[] = [
  ...DashboardStaffCollectionColumns.slice(0, -1),
  collectedBy,
  ...DashboardStaffCollectionColumns.slice(-1),
];

/** The reseller collection card list. */
export const DashboardResellerCollectionDetailColumns: ColumnDef<DashboardResellerCollectionDetail>[] = [
  {
    accessorKey: "payment_date",
    header: ({ column }) => <DataTableColumnHeader column={column} title="dashboard.card_details.payment_date" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm">{plain(row.original.payment_date)}</span>,
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "reseller",
    accessorFn: (row) => row.reseller?.name ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="dashboard.card_details.reseller" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm font-medium capitalize">{plain(row.original.reseller?.name)}</span>,
    enableSorting: false,
  },
  {
    id: "fund",
    accessorFn: (row) => row.fund?.name ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="dashboard.staff_collection.filters.fund" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm capitalize">{plain(row.original.fund?.name)}</span>,
    enableSorting: false,
  },
  {
    accessorKey: "note",
    header: ({ column }) => <DataTableColumnHeader column={column} title="common.note" />,
    cell: ({ row }) => {
      const note = plain(row.original.note);
      return (
        <span className="block max-w-[240px] truncate text-sm" title={note}>
          {note}
        </span>
      );
    },
    enableSorting: false,
  },
  {
    accessorKey: "amount",
    header: ({ column }) => <DataTableColumnHeader column={column} title="payment.amount.label" />,
    cell: ({ row }) => <AmountCell amount={row.original.amount} />,
    enableSorting: false,
    enableHiding: false,
  },
];
