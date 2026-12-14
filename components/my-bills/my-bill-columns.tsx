"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { CreditCard, Eye, ReceiptText, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import InvoiceViewDialog from "@/components/invoices/invoice-view-dialog";
import type { InvoiceRow } from "@/components/invoices/invoice-type";
import MyBillExpenseDialog from "@/components/my-bills/my-bill-expense-dialog";
import {
    billDay,
    myBillAsInvoice,
    myBillAsResellerBill,
    myBillPayWay,
    type MyBillRow,
} from "@/components/my-bills/my-bill-type";
import ResellerBillPayDialog from "@/components/reseller-bills/reseller-bill-pay-dialog";
import { Badge } from "@/components/ui/badge";
import { usePermissions, useSafeProfile } from "@/context/app-provider";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
    paid: "theme-badge-success",
    due: "theme-badge-danger",
    partial: "theme-badge-warning",
};

export const BillStatusBadge: FC<{ status: string }> = ({ status }) => {
    const { t } = useTranslation();
    const value = status === "partial_paid" ? "partial" : status || "due";

    return <Badge className={cn(STATUS_STYLES[value])}>{t(`my_bill.status.${value}`, { defaultValue: value })}</Badge>;
};

const BillActions: FC<{ bill: MyBillRow }> = ({ bill }) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const profile = useSafeProfile()?.profile;
    const customer = profile?.reseller?.company || profile?.reseller?.name || profile?.company?.name || null;
    const payWay = myBillPayWay(bill);

    const actions: RowAction[] = [
        {
            key: "view",
            label: "my_bill.actions.view",
            icon: Eye,
            // The bill is in the issuer's books, not this account's: it is shown from the row.
            dialog: (state) => (
                <InvoiceViewDialog
                    invoiceKey={bill.id}
                    fallback={myBillAsInvoice(bill, customer, t(`my_bill.kind.${bill.kind}`)) as unknown as InvoiceRow}
                    fetchDetail={false}
                    ownLogo={false}
                    {...state}
                />
            ),
        },
        {
            key: "pay-wallet",
            label: "reseller_bill.pay.title",
            icon: Wallet,
            permitted: hasPermission("reseller-invoices.pay"),
            visible: payWay === "wallet",
            dialog: (state) => <ResellerBillPayDialog bill={myBillAsResellerBill(bill)} {...state} />,
        },
        {
            key: "pay-subscription",
            label: "my_bill.actions.pay",
            icon: CreditCard,
            visible: payWay === "subscription",
            href: "/subscription?tab=invoices",
        },
        {
            key: "expense",
            label: "my_bill.expense.title",
            icon: ReceiptText,
            permitted: hasPermission("expenses.create"),
            visible: bill.expense === null && bill.expense_amount > 0,
            dialog: (state) => <MyBillExpenseDialog bill={bill} {...state} />,
        },
    ];

    return <RowActions actions={actions} defaultStyle="icons" className="mr-2" />;
};

const Money: FC<{ value: number; className?: string }> = ({ value, className }) => (
    <span className={cn("text-sm tabular-nums", className)}>৳{formatMoney(value)}</span>
);

const KindCell: FC<{ bill: MyBillRow }> = ({ bill }) => {
    const { t } = useTranslation();

    return (
        <div className="min-w-0">
            <div className="text-sm font-medium">{t(`my_bill.kind.${bill.kind}`)}</div>
            {bill.title ? <div className="truncate text-xs text-muted-foreground">{bill.title}</div> : null}
        </div>
    );
};

const ExpenseCell: FC<{ bill: MyBillRow }> = ({ bill }) => {
    const { t } = useTranslation();
    if (bill.expense) {
        return (
            <span className="text-sm">
                {t("my_bill.expense.recorded", { number: bill.expense.number ?? "" })}
            </span>
        );
    }

    return <span className="text-sm text-muted-foreground">{bill.expense_amount > 0 ? t("my_bill.expense.not_recorded") : "—"}</span>;
};

export const myBillColumns: ColumnDef<MyBillRow>[] = [
    {
        accessorKey: "number",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.number" />,
        cell: ({ row }) => <span className="text-sm font-medium">{row.original.number ?? "—"}</span>,
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "kind",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.kind" />,
        cell: ({ row }) => <KindCell bill={row.original} />,
        enableSorting: false,
    },
    {
        id: "issuer",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.issuer" />,
        cell: ({ row }) => <span className="text-sm">{row.original.issuer.name || "—"}</span>,
        enableSorting: false,
    },
    {
        accessorKey: "issued_on",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.issued_on" />,
        cell: ({ row }) => <span className="text-sm">{billDay(row.original.issued_on)}</span>,
        enableSorting: false,
    },
    {
        accessorKey: "amount",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.amount" />,
        cell: ({ row }) => <Money value={row.original.amount} className="font-semibold text-primary" />,
        enableSorting: false,
    },
    {
        accessorKey: "paid",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.paid" />,
        cell: ({ row }) => <Money value={row.original.paid} />,
        enableSorting: false,
    },
    {
        accessorKey: "due",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.due" />,
        cell: ({ row }) => <Money value={row.original.due} className={row.original.due > 0 ? "text-destructive" : undefined} />,
        enableSorting: false,
    },
    {
        accessorKey: "status",
        header: ({ column }) => <DataTableColumnHeader column={column} title="common.status" />,
        cell: ({ row }) => <BillStatusBadge status={row.original.status} />,
        enableSorting: false,
    },
    {
        id: "expense",
        header: ({ column }) => <DataTableColumnHeader column={column} title="my_bill.columns.expense" />,
        cell: ({ row }) => <ExpenseCell bill={row.original} />,
        enableSorting: false,
    },
    {
        id: "actions",
        header: () => null,
        cell: ({ row }) => <BillActions bill={row.original} />,
        enableSorting: false,
        enableHiding: false,
    },
];
