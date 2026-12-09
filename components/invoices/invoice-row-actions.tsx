"use client";

import { FC, useState } from "react";
import { z } from "zod";
import { usePermissions } from "@/context/app-provider";
import type { InvoiceDetail, InvoiceRow } from "@/components/invoices/invoice-type";
import { CreditCard, Edit, Eye, Printer } from "lucide-react";
import InvoicePrintDialog from "@/components/invoices/invoice-print-dialog";
import InvoiceViewDialog from "@/components/invoices/invoice-view-dialog";
import dynamic from "next/dynamic";
const BulkInvoicePayDialog = dynamic(() => import("./bulk-invoice-pay-dialog"), { ssr: false });
import { ClientRowSchema, type InvoiceDueItem } from "@/components/clients/client-type";
import { useFetch } from "@/app/actions";
import { toNumber } from "@/lib/helper/helper";
import { useInPageActions } from "@/components/clients/workspace/in-page-actions";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

// The client the due bills belong to, as the pay dialog takes it from a client list row.
// The API leaves a missing name out: it must not drop the client (and its linked bills).
const PayClientSchema = ClientRowSchema.pick({
    id: true,
    uuid: true,
    sid: true,
    pppoe_username: true,
    is_linked: true,
    linked_clients: true,
}).extend({ name: z.string().nullish().transform((name) => name ?? "") });
type PayClient = z.infer<typeof PayClientSchema>;

type InvoiceRowActionsProps = {
    invoice: InvoiceRow;
    queryKey?: string;
};

/**
 * An invoice row's actions. Shown as icons or a ⋯ menu (⚙ → Row actions on the
 * invoices list). The view and print dialogs are mounted only while open.
 */
const InvoiceRowActions: FC<InvoiceRowActionsProps> = ({ invoice, queryKey = "invoices" }) => {
    const { hasPermission } = usePermissions();
    // Client workspace: the invoice is edited in a dialog there, not on its own page.
    const inPage = useInPageActions();
    const [payOpen, setPayOpen] = useState(false);
    const [invoiceDue, setInvoiceDue] = useState<InvoiceDueItem[]>([]);
    const [payClient, setPayClient] = useState<PayClient | null>(null);
    const [loading, setLoading] = useState(false);
    const normalizedStatus = invoice.status === "partial_paid" ? "partial" : invoice.status;
    const isOpenBill = normalizedStatus === "due" || normalizedStatus === "partial";
    // A bill that used the client's advance has a payment to show even while it is due.
    const usedAdvance = toNumber(invoice.advance_amount) > 0;

    // Pay first loads every due bill of the client, then opens the pay dialog with them.
    // The answer is the client itself: passed on, the dialog lists the bills of its linked
    // connections too, as it does from the client list. A bill to a reseller has no client.
    const openPay = async () => {
        setLoading(true);
        const data = await useFetch({
            url: `/invoice-due/${invoice?.id}`,
        });
        const invoicesDue = await data?.data?.invoiceDue;
        const client = PayClientSchema.safeParse(data?.data);
        setInvoiceDue(Array.isArray(invoicesDue) ? invoicesDue : []);
        setPayClient(client.success && (client.data.id || client.data.uuid) ? client.data : null);
        setPayOpen(true);
        setLoading(false);
    };

    const editInPage = inPage?.editInvoice;
    const actions: RowAction[] = [
        {
            key: "edit",
            label: "invoice.edit.title",
            icon: Edit,
            permitted: hasPermission("invoices.edit"),
            visible: isOpenBill,
            ...(editInPage
                ? { onSelect: () => editInPage(invoice) }
                : { href: `/invoices/edit/${invoice.id}` }),
        },
        {
            key: "pay",
            label: "invoice.actions.pay",
            icon: CreditCard,
            permitted: hasPermission("invoices.pay"),
            visible: isOpenBill,
            loading,
            onSelect: () => void openPay(),
        },
        {
            key: "view",
            label: "invoice.actions.view",
            icon: Eye,
            permitted: hasPermission("invoices.show"),
            dialog: (state) => (
                <InvoiceViewDialog invoiceKey={invoice.uuid ?? ""} fallback={invoice} {...state} />
            ),
        },
        {
            key: "print",
            label: "invoice.actions.print",
            icon: Printer,
            permitted: hasPermission("invoices.show"),
            visible: normalizedStatus === "paid" || normalizedStatus === "partial" || usedAdvance,
            dialog: (state) => <InvoicePrintDialog invoices={[invoice as InvoiceDetail]} {...state} />,
        },
        deleteRowAction({
            label: "invoice.actions.delete",
            permitted: hasPermission("invoices.delete"),
            api_url: `invoices/${invoice.id}`,
            keys: queryKey,
            confirmMessage: "invoice.delete_confirmation",
            buttonText: "invoice.actions.delete",
        }),
    ];

    return (
        <>
            <RowActions actions={actions} defaultStyle="icons" className="mr-2" />
            {invoiceDue.length > 0 && (
                <BulkInvoicePayDialog
                    key={invoiceDue.map((item) => item.uuid).join(",")}
                    invoiceDue={invoiceDue}
                    walletBalance={invoice.wallet_balance}
                    client={payClient}
                    open={payOpen}
                    onOpenChange={setPayOpen}
                />
            )}
        </>
    );
};

export default InvoiceRowActions;
