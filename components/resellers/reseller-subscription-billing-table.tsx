"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { CircleCheck, Clock, TriangleAlert, Users } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { BillStatusBadge } from "@/components/my-bills/my-bill-columns";
import { billDay } from "@/components/my-bills/my-bill-type";
import StatChips, { type StatChip } from "@/components/stat-chips";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { formatMoney } from "@/lib/helper/helper";

/** One reseller of the company and what ISPTIK bills it, as GET /reseller-subscription-billing returns it. */
export type ResellerBillingRow = {
    reseller: { id: string; name: string };
    plan: string | null;
    billing_period: "month" | "year" | null;
    slab: { position: number; max_clients: number | null } | null;
    clients: number | null;
    price: number | null;
    paid_until: string | null;
    due: number;
    last_bill: { status: string; amount: number; issued_on: string | null } | null;
};

type Payload = {
    rows: ResellerBillingRow[];
    totals: { resellers: number; paid: number; unpaid: number; owed: number };
};

const PlanCell: FC<{ row: ResellerBillingRow }> = ({ row }) => {
    const { t } = useTranslation();
    if (!row.plan) return <span className="text-sm text-muted-foreground">{t("reseller_billing.no_plan")}</span>;

    return (
        <div className="min-w-0">
            <div className="truncate text-sm font-medium">{row.plan}</div>
            {row.slab ? (
                <div className="truncate text-xs text-muted-foreground">
                    {row.slab.max_clients === null
                        ? t("reseller_billing.slab_open", { slab: row.slab.position })
                        : t("reseller_billing.slab_up_to", { slab: row.slab.position, count: row.slab.max_clients })}
                </div>
            ) : null}
        </div>
    );
};

const PriceCell: FC<{ row: ResellerBillingRow }> = ({ row }) => {
    const { t } = useTranslation();
    if (row.price === null) return <span className="text-sm text-muted-foreground">—</span>;

    return (
        <span className="text-sm tabular-nums">
            ৳{formatMoney(row.price)}
            <span className="text-muted-foreground"> / {t(`reseller_billing.period.${row.billing_period ?? "month"}`)}</span>
        </span>
    );
};

const columns: ColumnDef<ResellerBillingRow>[] = [
    {
        id: "reseller",
        header: ({ column }) => <DataTableColumnHeader column={column} title="reseller_billing.columns.reseller" />,
        cell: ({ row }) => <span className="text-sm font-medium">{row.original.reseller.name}</span>,
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "plan",
        header: ({ column }) => <DataTableColumnHeader column={column} title="reseller_billing.columns.plan" />,
        cell: ({ row }) => <PlanCell row={row.original} />,
        enableSorting: false,
    },
    {
        accessorKey: "clients",
        header: ({ column }) => <DataTableColumnHeader column={column} title="reseller_billing.columns.clients" />,
        cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.clients ?? "—"}</span>,
        enableSorting: false,
    },
    {
        accessorKey: "price",
        header: ({ column }) => <DataTableColumnHeader column={column} title="reseller_billing.columns.price" />,
        cell: ({ row }) => <PriceCell row={row.original} />,
        enableSorting: false,
    },
    {
        accessorKey: "paid_until",
        header: ({ column }) => <DataTableColumnHeader column={column} title="reseller_billing.columns.paid_until" />,
        cell: ({ row }) => <span className="text-sm">{billDay(row.original.paid_until)}</span>,
        enableSorting: false,
    },
    {
        id: "last_bill",
        header: ({ column }) => <DataTableColumnHeader column={column} title="reseller_billing.columns.last_bill" />,
        cell: ({ row }) => {
            const bill = row.original.last_bill;
            if (!bill) return <span className="text-sm text-muted-foreground">—</span>;

            return (
                <div className="flex items-center gap-2">
                    <BillStatusBadge status={bill.status} />
                    <span className="text-xs text-muted-foreground">{billDay(bill.issued_on)}</span>
                </div>
            );
        },
        enableSorting: false,
    },
    {
        accessorKey: "due",
        header: ({ column }) => <DataTableColumnHeader column={column} title="reseller_billing.columns.due" />,
        cell: ({ row }) => (
            <span className={row.original.due > 0 ? "text-sm font-semibold tabular-nums text-destructive" : "text-sm tabular-nums"}>
                ৳{formatMoney(row.original.due)}
            </span>
        ),
        enableSorting: false,
    },
];

/**
 * The company's view of what ISPTIK bills its resellers: each reseller's plan, slab, price and
 * what it still owes. Read only: the reseller pays ISPTIK itself.
 */
const ResellerSubscriptionBillingTable: FC = () => {
    const { t } = useTranslation();
    const { data, isLoading, isFetching, error: listError } = useApiQuery<ApiResponse<Payload>>({
        queryKey: ["reseller-subscription-billing"],
        url: "reseller-subscription-billing",
        pagination: false,
    });
    const totals = data?.data?.totals;

    const chips: StatChip[] = [
        { key: "resellers", label: "reseller_billing.totals.resellers", icon: Users, format: "count", amount: totals?.resellers ?? 0 },
        { key: "paid", label: "reseller_billing.totals.paid", icon: CircleCheck, tone: "theme-tone-success", format: "count", amount: totals?.paid ?? 0 },
        { key: "unpaid", label: "reseller_billing.totals.unpaid", icon: TriangleAlert, tone: "theme-tone-danger", format: "count", amount: totals?.unpaid ?? 0 },
        { key: "owed", label: "reseller_billing.totals.owed", icon: Clock, tone: "theme-tone-warning", amount: totals?.owed ?? 0 },
    ];

    const toolbar: DataTableToolbarConfig = { title: t("reseller_billing.title") };

    return (
        <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t("reseller_billing.intro")}</p>
            <StatChips items={chips} isLoading={isLoading} />
            <DataTable
                error={listError}
                data={data?.data?.rows ?? []}
                columns={columns}
                isLoading={isLoading}
                isFetching={isFetching}
                toolbar={toolbar}
                emptyMessage="reseller_billing.empty"
            />
        </div>
    );
};

export default ResellerSubscriptionBillingTable;
