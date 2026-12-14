"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { HandCoins } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { billDay } from "@/components/my-bills/my-bill-type";
import SubscriptionInvoicePayDialog from "@/components/subscription-invoices/subscription-invoice-pay-dialog";
import {
    subscriptionInvoiceDue,
    type SubscriptionInvoiceRow,
} from "@/components/subscription-invoices/subscription-invoice-type";
import { Badge } from "@/components/ui/badge";
import { usePermissions } from "@/context/app-provider";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

const StatusCell: FC<{ invoice: SubscriptionInvoiceRow }> = ({ invoice }) => {
    const { t } = useTranslation();
    const key = invoice.status === "paid" ? "paid" : invoice.overdue ? "overdue" : invoice.status === "partial" ? "partial" : "due";
    const style = key === "paid" ? "theme-badge-success" : key === "partial" ? "theme-badge-warning" : "theme-badge-danger";

    return <Badge className={cn(style)}>{t(`subscription_invoice.status.${key}`)}</Badge>;
};

const BilledToCell: FC<{ invoice: SubscriptionInvoiceRow }> = ({ invoice }) => {
    const { t } = useTranslation();
    const { type, name, company } = invoice.billed_to;

    return (
        <div className="min-w-0">
            <div className="truncate text-sm font-medium">{name || "—"}</div>
            <div className="truncate text-xs text-muted-foreground">
                {type === "reseller"
                    ? t("subscription_invoice.reseller_of", { company: company?.name ?? "—" })
                    : t("subscription_invoice.payer.company_one")}
            </div>
        </div>
    );
};

const PaymentsCell: FC<{ invoice: SubscriptionInvoiceRow }> = ({ invoice }) => {
    const { t } = useTranslation();
    if (invoice.payments.length === 0) return <span className="text-sm text-muted-foreground">—</span>;

    return (
        <ul className="space-y-0.5 text-sm">
            {invoice.payments.map((payment, index) => (
                <li key={index}>
                    <span className="font-medium">{t(`subscription_invoice.method.${payment.method}`)}</span>
                    <span className="text-muted-foreground">
                        {payment.fund ? ` · ${payment.fund}` : ""} · {billDay(payment.paid_on)}
                    </span>
                </li>
            ))}
        </ul>
    );
};

const Actions: FC<{ invoice: SubscriptionInvoiceRow }> = ({ invoice }) => {
    const { hasPermission } = usePermissions();
    const actions: RowAction[] = [
        {
            key: "record-payment",
            label: "subscription_invoice.pay.title",
            icon: HandCoins,
            permitted: hasPermission("company-subscriptions.invoices.pay"),
            visible: invoice.status !== "paid" && subscriptionInvoiceDue(invoice) > 0,
            dialog: (state) => <SubscriptionInvoicePayDialog invoice={invoice} {...state} />,
        },
    ];

    return <RowActions actions={actions} defaultStyle="icons" className="mr-2" />;
};

const money = (value: number, className?: string) => (
    <span className={cn("text-sm tabular-nums", className)}>৳{formatMoney(value)}</span>
);

export const subscriptionInvoiceColumns: ColumnDef<SubscriptionInvoiceRow>[] = [
    {
        accessorKey: "number",
        header: ({ column }) => <DataTableColumnHeader column={column} title="subscription_invoice.columns.number" />,
        cell: ({ row }) => (
            <div className="min-w-0">
                <div className="text-sm font-medium">{row.original.number ?? "—"}</div>
                {row.original.title ? <div className="truncate text-xs text-muted-foreground">{row.original.title}</div> : null}
            </div>
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "billed_to",
        header: ({ column }) => <DataTableColumnHeader column={column} title="subscription_invoice.columns.billed_to" />,
        cell: ({ row }) => <BilledToCell invoice={row.original} />,
        enableSorting: false,
    },
    {
        accessorKey: "issued_on",
        header: ({ column }) => <DataTableColumnHeader column={column} title="subscription_invoice.columns.issued_on" />,
        cell: ({ row }) => <span className="text-sm">{billDay(row.original.issued_on)}</span>,
        enableSorting: false,
    },
    {
        accessorKey: "due_on",
        header: ({ column }) => <DataTableColumnHeader column={column} title="subscription_invoice.columns.due_on" />,
        cell: ({ row }) => <span className="text-sm">{billDay(row.original.due_on)}</span>,
        enableSorting: false,
    },
    {
        accessorKey: "amount",
        header: ({ column }) => <DataTableColumnHeader column={column} title="subscription_invoice.columns.amount" />,
        cell: ({ row }) => money(row.original.amount, "font-semibold text-primary"),
        enableSorting: false,
    },
    {
        accessorKey: "paid",
        header: ({ column }) => <DataTableColumnHeader column={column} title="subscription_invoice.columns.received" />,
        cell: ({ row }) => money(row.original.paid),
        enableSorting: false,
    },
    {
        accessorKey: "status",
        header: ({ column }) => <DataTableColumnHeader column={column} title="common.status" />,
        cell: ({ row }) => <StatusCell invoice={row.original} />,
        enableSorting: false,
    },
    {
        id: "payments",
        header: ({ column }) => <DataTableColumnHeader column={column} title="subscription_invoice.columns.payments" />,
        cell: ({ row }) => <PaymentsCell invoice={row.original} />,
        enableSorting: false,
    },
    {
        id: "actions",
        header: () => null,
        cell: ({ row }) => <Actions invoice={row.original} />,
        enableSorting: false,
        enableHiding: false,
    },
];
