"use client";

import { FC, useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import DisplayCount from "@/components/display-count";
import LazyBulkInvoicePayDialog from "@/components/invoices/lazy-bulk-invoice-pay-dialog";
import { usePermissions } from "@/context/app-provider";
import { ClientRow } from "@/components/clients/client-type";
import { clientTotalDue } from "@/components/clients/client-due";
import { cn } from "@/lib/utils";

type Props = { client: ClientRow };

const ClientBillingPaymentCell: FC<Props> = ({ client }) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const [payOpen, setPayOpen] = useState(false);
    const [payLoading, setPayLoading] = useState(false);
    const inactive = client.status === 0;
    // What is left to pay: discounts and part payments are already taken off.
    const dueAmount = clientTotalDue(client.invoiceDue);
    const canPay = hasPermission("invoices.pay");
    // A due invoice wins; the wallet advance is shown only when nothing is due.
    const advanceAmount = Number(client.wallet?.balance ?? 0);
    const showAdvance = dueAmount <= 0 && advanceAmount > 0;

    return (
        <div className="flex flex-col gap-0.5 min-w-[120px]">
            <div className="flex items-center gap-1">
                <span className={cn("font-semibold text-sm capitalize", inactive && "text-destructive")}>
                    {t(showAdvance ? "client.table.advance" : "client.table.total_due")}:{" "}
                    <DisplayCount amount={showAdvance ? advanceAmount : dueAmount} formatCurrency />
                </span>
                {canPay && dueAmount > 0 && (
                    <MyButton
                        action="edit"
                        icon={false}
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 shrink-0"
                        disabled={payLoading}
                        onClick={() => setPayOpen(true)}
                        tooltip="client.actions.pay"
                        aria-label={t("client.actions.pay")}
                        aria-busy={payLoading}
                    >
                        {payLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <CreditCard className="h-3.5 w-3.5" />
                        )}
                    </MyButton>
                )}
            </div>
            <span className={cn("text-sm capitalize", inactive && "text-destructive")}>
                {client.billing_term || "—"}
            </span>
            <span className={cn("text-xs text-muted-foreground")}>
                {t("client.table.deadline")}: {client.payment_deadline || "—"}
            </span>
            {canPay && (
                <LazyBulkInvoicePayDialog
                    invoiceDue={client.invoiceDue ?? []}
                    walletBalance={client.wallet?.balance}
                    client={client}
                    open={payOpen}
                    onOpenChange={setPayOpen}
                    onLoadingChange={setPayLoading}
                />
            )}
        </div>
    );
};

export default ClientBillingPaymentCell;
