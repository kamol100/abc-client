"use client";

import { ColumnDef } from "@tanstack/react-table";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import type { DashboardStaffCollectionDetail } from "@/components/dashboard/dashboard-type";
import DisplayCount from "@/components/display-count";
import { usePermissions } from "@/context/app-provider";
import { toNumber } from "@/lib/helper/helper";

/**
 * The client's name with the PPPoE username under it. Both open the client view
 * when the user may see clients; otherwise they are plain text.
 */
export function CollectionClientCell({ client }: { client: DashboardStaffCollectionDetail["client"] }) {
  const { hasPermission } = usePermissions();
  const name = client?.name?.trim() || "—";
  const username = client?.pppoe_username?.trim() || "";
  const clientId = client?.uuid?.trim() || "";

  const lines = (
    <>
      <span className="block truncate capitalize" title={name}>
        {name}
      </span>
      {username && (
        <span className="block truncate text-xs text-muted-foreground" title={username}>
          {username}
        </span>
      )}
    </>
  );

  if (!clientId || !hasPermission("clients.show")) {
    return <div className="max-w-[180px] text-sm">{lines}</div>;
  }

  return (
    <ClientViewLink
      clientId={clientId}
      className="block max-w-[180px] text-sm underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
    >
      {lines}
    </ClientViewLink>
  );
}

export const DashboardStaffCollectionColumns: ColumnDef<DashboardStaffCollectionDetail>[] = [
  {
    id: "invoice_id",
    accessorFn: (row) => row.invoice?.trackID ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.invoice_id" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm font-medium">{row.original.invoice?.trackID ?? "—"}</span>,
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "create_date",
    accessorFn: (row) => row.invoice?.create_date ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.create_date" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.invoice?.create_date ?? "—"}</span>,
    enableSorting: false,
  },
  {
    id: "due_date",
    accessorFn: (row) => row.invoice?.due_date ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.due_date" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.invoice?.due_date ?? "—"}</span>,
    enableSorting: false,
  },
  {
    id: "invoice_type",
    accessorFn: (row) => row.invoice?.invoice_type?.name ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.type" />,
    cell: ({ row }) => <span className="whitespace-nowrap text-sm capitalize">{row.original.invoice?.invoice_type?.name ?? "—"}</span>,
    enableSorting: false,
  },
  {
    id: "client",
    accessorFn: (row) => row.client?.name ?? "",
    header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.filter.client" />,
    cell: ({ row }) => <CollectionClientCell client={row.original.client} />,
    enableSorting: false,
  },
  {
    accessorKey: "note",
    header: ({ column }) => <DataTableColumnHeader column={column} title="common.note" />,
    cell: ({ row }) => {
      const note = row.original.note?.trim() || "—";
      return (
        <span className="block max-w-[200px] truncate text-sm" title={note}>
          {note}
        </span>
      );
    },
    enableSorting: false,
  },
  {
    accessorKey: "amount",
    header: ({ column }) => <DataTableColumnHeader column={column} title="payment.amount.label" />,
    cell: ({ row }) => (
      <span className="font-semibold text-primary">
        <DisplayCount amount={toNumber(row.original.amount)} formatCurrency />
      </span>
    ),
    enableSorting: false,
    enableHiding: false,
  },
];
