"use client";

import { FC, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import InvoiceForm from "@/components/invoices/invoice-form";
import type { InvoiceRow } from "@/components/invoices/invoice-type";
import ProductOutForm from "@/components/products/product-out-form";
import { useClientNumericId } from "@/components/clients/workspace/use-client-numeric-id";
import { toNumber } from "@/lib/helper/helper";

/** Stands in for a form while the client's numeric id loads; the dialog has a fixed height, so nothing moves. */
const FormSkeleton: FC = () => (
    <div className="space-y-4" aria-hidden>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-9 w-full" />
                </div>
            ))}
        </div>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-28 w-full" />
    </div>
);

function FormBody({
    numericId,
    isLoading,
    children,
}: {
    numericId: number | undefined;
    isLoading: boolean;
    children: (numericId: number) => ReactNode;
}) {
    const { t } = useTranslation();
    if (numericId) return <>{children(numericId)}</>;
    if (isLoading) return <FormSkeleton />;
    return <p className="py-6 text-center text-sm text-destructive">{t("client.invoice_dialog.load_error")}</p>;
}

const DIALOG_CLASS = "w-[calc(100vw-2rem)] sm:w-full h-[min(90vh,56rem)]";

/** Edits one of the client's invoices without leaving the workspace. */
export const ClientInvoiceEditDialog: FC<{
    clientUuid: string;
    /** Null: closed. */
    invoice: InvoiceRow | null;
    onClose: () => void;
}> = ({ clientUuid, invoice, onClose }) => {
    const queryClient = useQueryClient();
    const open = invoice !== null;
    const { numericId, walletBalance, isLoading } = useClientNumericId(clientUuid, open);

    return (
        <MyDialog
            open={open}
            onOpenChange={(next) => !next && onClose()}
            title="invoice.edit.title"
            size="4xl"
            contentClassName={DIALOG_CLASS}
        >
            {invoice && (
                <FormBody numericId={numericId} isLoading={isLoading}>
                    {(id) => (
                        <InvoiceForm
                            key={String(invoice.id)}
                            mode="edit"
                            data={{ id: invoice.id }}
                            clientId={id}
                            walletBalance={toNumber(walletBalance)}
                            onClose={onClose}
                            // Client rows carry due invoices (used by the Pay action and the due total).
                            onSuccess={() => void queryClient.invalidateQueries({ queryKey: ["clients"] })}
                        />
                    )}
                </FormBody>
            )}
        </MyDialog>
    );
};

/** Issues stock to this client (a stock-out with the client already chosen). */
export const ClientProductIssueDialog: FC<{
    clientUuid: string;
    clientName?: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}> = ({ clientUuid, clientName, open, onOpenChange }) => {
    const queryClient = useQueryClient();
    const [formKey, setFormKey] = useState(0);
    const { numericId, isLoading } = useClientNumericId(clientUuid, open);

    const handleOpenChange = (next: boolean) => {
        onOpenChange(next);
        if (!next) setFormKey((key) => key + 1);
    };

    return (
        <MyDialog
            open={open}
            onOpenChange={handleOpenChange}
            title="client.workspace.issue_product_title"
            titleValues={{ name: clientName ?? "" }}
            description="client.workspace.issue_product_description"
            size="5xl"
            contentClassName={DIALOG_CLASS}
        >
            {open && (
                <FormBody numericId={numericId} isLoading={isLoading}>
                    {(id) => (
                        <ProductOutForm
                            key={formKey}
                            mode="create"
                            clientId={id}
                            onClose={() => handleOpenChange(false)}
                            onSuccess={() => {
                                // The client's product list, and the invoice a stock-out can create.
                                void queryClient.invalidateQueries({
                                    queryKey: ["products-out-reports"],
                                });
                                void queryClient.invalidateQueries({ queryKey: ["invoices"] });
                                void queryClient.invalidateQueries({ queryKey: ["clients"] });
                            }}
                        />
                    )}
                </FormBody>
            )}
        </MyDialog>
    );
};
