"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import DisplayCount from "@/components/display-count";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import type {
    InvoiceDueZoneBill,
    InvoiceDueZoneKey,
    InvoiceDueZoneTableRow,
} from "@/components/reports/invoice-due-zone/invoice-due-zone-type";
import { usePermissions } from "@/context/app-provider";
import { cn } from "@/lib/utils";

const STATUS_BADGE_TYPE: Record<string, MyBadgeType> = { due: "decline", partial: "warning" };

function Money({ amount, className }: { amount: number; className?: string }) {
    return (
        <span className={cn("whitespace-nowrap tabular-nums", className)}>
            <DisplayCount amount={amount} formatCurrency />
        </span>
    );
}

/** The zone's name as the list shows it: "All zones", "No zone" or the name. */
export function useZoneLabel() {
    const { t } = useTranslation();
    return (row: Pick<InvoiceDueZoneTableRow, "key" | "zone">) => {
        if (row.key === "all") return t("invoice_due_zone.all_zones");
        if (row.key === "none") return t("invoice_due_zone.no_zone");
        return row.zone?.trim() || `#${row.key}`;
    };
}

export function useInvoiceDueZoneColumns(
    selected: InvoiceDueZoneKey,
    onSelect: (key: InvoiceDueZoneKey) => void,
): ColumnDef<InvoiceDueZoneTableRow>[] {
    const label = useZoneLabel();

    return useMemo(
        () => [
            {
                id: "zone",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.zone" />,
                cell: ({ row }) => {
                    const active = row.original.key === selected;
                    return (
                        <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => onSelect(row.original.key)}
                            className={cn(
                                "-mx-2 max-w-[240px] truncate rounded-md px-2 py-0.5 text-left text-sm font-medium",
                                active
                                    ? "bg-primary text-primary-foreground"
                                    : "underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 hover:bg-muted hover:decoration-solid",
                                row.original.key === "all" && "text-xs uppercase tracking-wide",
                            )}
                        >
                            {label(row.original)}
                        </button>
                    );
                },
                enableSorting: false,
                enableHiding: false,
            },
            {
                accessorKey: "invoices",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.invoices" />,
                cell: ({ row }) => <span className="tabular-nums text-sm">{row.original.invoices}</span>,
                enableSorting: false,
            },
            {
                accessorKey: "clients",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.clients" />,
                cell: ({ row }) => <span className="tabular-nums text-sm">{row.original.clients}</span>,
                enableSorting: false,
            },
            {
                accessorKey: "due_amount",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.due" />,
                cell: ({ row }) => <Money amount={row.original.due_amount} className="font-semibold text-primary" />,
                enableSorting: false,
                enableHiding: false,
            },
        ],
        [label, onSelect, selected],
    );
}

function BillClient({ client }: { client: InvoiceDueZoneBill["client"] }) {
    const { hasPermission } = usePermissions();
    const name = client?.name?.trim() ?? "";
    const uuid = client?.uuid?.trim() ?? "";
    const sub = client?.pppoe_username || client?.phone || "";
    const nameNode =
        name !== "" && uuid !== "" && hasPermission("clients.show") ? (
            <ClientViewLink clientId={uuid} className="text-sm underline-offset-4 hover:underline">
                {name}
            </ClientViewLink>
        ) : (
            <span className="text-sm">{name || "—"}</span>
        );

    return (
        <div className="flex min-w-0 max-w-[240px] flex-col">
            <span className="truncate">{nameNode}</span>
            {sub ? <span className="truncate text-xs text-muted-foreground">{sub}</span> : null}
        </div>
    );
}

export function useInvoiceDueZoneBillColumns(): ColumnDef<InvoiceDueZoneBill>[] {
    const { t } = useTranslation();
    const noZone = t("invoice_due_zone.no_zone");

    return useMemo(
        () => [
            {
                accessorKey: "trackID",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice.invoice_id" />,
                cell: ({ row }) => <span className="text-sm font-medium">{row.original.trackID ?? "—"}</span>,
                enableSorting: false,
                enableHiding: false,
            },
            {
                id: "client",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.client" />,
                cell: ({ row }) => <BillClient client={row.original.client} />,
                enableSorting: false,
            },
            {
                id: "zone",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.zone" />,
                cell: ({ row }) => (
                    <span className="block max-w-[180px] truncate text-sm">{row.original.zone?.name ?? noZone}</span>
                ),
                enableSorting: false,
            },
            {
                accessorKey: "create_date",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.create_date" />,
                cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.create_date ?? "—"}</span>,
                enableSorting: false,
            },
            {
                accessorKey: "due_date",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.due_date" />,
                cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.due_date ?? "—"}</span>,
                enableSorting: false,
            },
            {
                accessorKey: "amount",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.amount" />,
                cell: ({ row }) => <Money amount={row.original.amount} className="text-sm" />,
                enableSorting: false,
            },
            {
                accessorKey: "paid",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.paid" />,
                cell: ({ row }) => <Money amount={row.original.paid} className="text-sm" />,
                enableSorting: false,
            },
            {
                accessorKey: "due_amount",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.due" />,
                cell: ({ row }) => <Money amount={row.original.due_amount} className="font-semibold text-primary" />,
                enableSorting: false,
                enableHiding: false,
            },
            {
                accessorKey: "status",
                header: ({ column }) => <DataTableColumnHeader column={column} title="invoice_due_zone.columns.status" />,
                cell: ({ row }) => {
                    const status = row.original.status ?? "";
                    if (!status) return <span className="text-sm">—</span>;
                    return (
                        <MyBadge type={STATUS_BADGE_TYPE[status] ?? "info"} variant="soft">
                            {t(`invoice.filter.status_${status}`, { defaultValue: status })}
                        </MyBadge>
                    );
                },
                enableSorting: false,
            },
        ],
        [noZone, t],
    );
}
