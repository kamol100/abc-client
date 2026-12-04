"use client";

import { FC, useState } from "react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { DeleteModal } from "@/components/delete-modal";
import { usePermissions } from "@/context/app-provider";
import type { InvoiceDetail, InvoiceRow } from "@/components/invoices/invoice-type";
import { CreditCard, Eye, Loader2, Printer } from "lucide-react";
import InvoicePrintDialog from "@/components/invoices/invoice-print-dialog";
import InvoiceViewDialog from "@/components/invoices/invoice-view-dialog";
import dynamic from "next/dynamic";
const BulkInvoicePayDialog = dynamic(() => import("./bulk-invoice-pay-dialog"), { ssr: false });
import { InvoiceDueItem } from "../clients/client-type";
import { useFetch } from "@/app/actions";
import { toNumber } from "@/lib/helper/helper";
import { useInPageActions } from "@/components/clients/workspace/in-page-actions";

type InvoiceRowActionsProps = {
    invoice: InvoiceRow;
    queryKey?: string;
};

const InvoiceRowActions: FC<InvoiceRowActionsProps> = ({ invoice, queryKey = "invoices" }) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    // Client workspace: the invoice is edited in a dialog there, not on its own page.
    const inPage = useInPageActions();
    const [payOpen, setPayOpen] = useState(false);
    const [printOpen, setPrintOpen] = useState(false);
    const [viewOpen, setViewOpen] = useState(false);
    const [invoiceDue, setInvoiceDue] = useState<InvoiceDueItem[]>([]);
    const [loading, setLoading] = useState(false);
    const normalizedStatus = invoice.status === "partial_paid" ? "partial" : invoice.status;

    const canEdit =
        hasPermission("invoices.edit") &&
        (normalizedStatus === "due" || normalizedStatus === "partial");
    const canPay =
        hasPermission("invoices.pay") &&
        (normalizedStatus === "due" || normalizedStatus === "partial");
    // A bill that used the client's advance has a payment to show even while it is due.
    const usedAdvance = toNumber(invoice.advance_amount) > 0;
    const canPrint =
        hasPermission("invoices.show") &&
        (normalizedStatus === "paid" || normalizedStatus === "partial" || usedAdvance);
    const canView = hasPermission("invoices.show");
    const canDelete = hasPermission("invoices.delete");
    const hasActions = canEdit || canPay || canPrint || canView || canDelete;

    if (!hasActions) {
        return <div className="text-right text-muted-foreground mr-2">-</div>;
    }
    return (
        <>
            <div className="flex items-center justify-end gap-2 mr-2">
                {canEdit && inPage?.editInvoice && (
                    <MyButton
                        variant="outline"
                        type="button"
                        onClick={() => inPage.editInvoice?.(invoice)}
                        aria-label={t("invoice.edit.title")}
                    />
                )}
                {canEdit && !inPage?.editInvoice && (
                    <MyButton
                        variant="outline"
                        url={`/invoices/edit/${invoice.id}`}
                    />
                )}

                {canPay && (
                    <MyButton
                        variant="outline"
                        onClick={async () => {
                            setLoading(true);
                            const data = await useFetch({
                                url: `/invoice-due/${invoice?.id}`,
                            });
                            const invoicesDue = await data?.data?.invoiceDue;
                            setInvoiceDue(Array.isArray(invoicesDue) ? invoicesDue : []);
                            setPayOpen(true);
                            setLoading(false);
                        }}
                        aria-label={t("invoice.actions.pay")}
                    >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                    </MyButton>
                )}

                {canView && (
                    <MyButton
                        variant="outline"
                        type="button"
                        tooltip="invoice.actions.view"
                        tooltipPlacement="top"
                        tooltipDelay={0}
                        onClick={(event) => {
                            event.stopPropagation();
                            setViewOpen(true);
                        }}
                        aria-label={t("invoice.actions.view")}
                    >
                        <Eye className="h-4 w-4" />
                    </MyButton>
                )}

                {canPrint && (
                    <MyButton
                        variant="outline"
                        type="button"
                        onClick={(event) => {
                            event.stopPropagation();
                            setPrintOpen(true);
                        }}
                        aria-label={t("invoice.actions.print")}
                    >
                        <Printer className="h-4 w-4" />
                    </MyButton>
                )}

                {canDelete && (
                    <DeleteModal
                        api_url={`invoices/${invoice.id}`}
                        keys={queryKey}
                        confirmMessage="invoice.delete_confirmation"
                        buttonText="invoice.actions.delete"
                    />
                )}
            </div>
            {invoiceDue.length > 0 && (
                <BulkInvoicePayDialog
                    key={invoiceDue.map((item) => item.uuid).join(",")}
                    invoiceDue={invoiceDue}
                    walletBalance={invoice.wallet_balance}
                    open={payOpen}
                    onOpenChange={setPayOpen}
                />)}
            <InvoicePrintDialog
                invoices={[invoice as InvoiceDetail]}
                open={printOpen}
                onOpenChange={setPrintOpen}
            />
            <InvoiceViewDialog
                invoiceKey={invoice.uuid ?? ""}
                fallback={invoice}
                open={viewOpen}
                onOpenChange={setViewOpen}
            />
        </>
    );
};

export default InvoiceRowActions;
