"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import FormBuilder from "@/components/form-wrapper/form-builder";
import type { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { MyDialog } from "@/components/my-dialog";
import {
    subscriptionInvoiceDue,
    subscriptionInvoicePaySchema,
    type SubscriptionInvoiceRow,
} from "@/components/subscription-invoices/subscription-invoice-type";
import { formatMoney } from "@/lib/helper/helper";
import { fundBalanceHint } from "@/components/funds/fund-balance-hint";

type Props = {
    invoice: SubscriptionInvoiceRow;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

const fields: FormFieldConfig[] = [
    {
        type: "dropdown",
        name: "fund_id",
        label: { labelText: "subscription_invoice.pay.fund.label", mandatory: true },
        placeholder: "subscription_invoice.pay.fund.placeholder",
        api: "/dropdown-funds",
        selectedHint: fundBalanceHint,
        valueKey: "fund",
        valueMapping: { idKey: "uuid", labelKey: "name" },
    },
    {
        type: "date",
        name: "received_on",
        label: { labelText: "subscription_invoice.pay.received_on.label", mandatory: true },
        placeholder: "subscription_invoice.pay.received_on.label",
    },
    {
        type: "text",
        name: "reference",
        label: { labelText: "subscription_invoice.pay.reference.label" },
        placeholder: "subscription_invoice.pay.reference.placeholder",
    },
    {
        type: "textarea",
        name: "note",
        label: { labelText: "subscription_invoice.pay.note.label" },
        placeholder: "subscription_invoice.pay.note.label",
        rows: 2,
    },
];

/**
 * A subscription bill the platform received in cash or by bank: it is marked paid in the
 * platform's books and in the subscriber's, and the money lands in the chosen fund. The fund
 * says whether it was cash or bank.
 */
const SubscriptionInvoicePayDialog: FC<Props> = ({ invoice, open, onOpenChange }) => {
    const { t } = useTranslation();

    return (
        <MyDialog open={open} onOpenChange={onOpenChange} title="subscription_invoice.pay.title" size="lg">
            <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border p-3 text-sm">
                <dt className="text-muted-foreground">{t("subscription_invoice.columns.number")}</dt>
                <dd className="text-right font-medium">{invoice.number ?? "—"}</dd>
                <dt className="text-muted-foreground">{t("subscription_invoice.columns.billed_to")}</dt>
                <dd className="text-right font-medium">{invoice.billed_to.name}</dd>
                <dt className="text-muted-foreground">{t("subscription_invoice.pay.amount")}</dt>
                <dd className="text-right font-semibold text-primary">৳{formatMoney(subscriptionInvoiceDue(invoice))}</dd>
            </dl>
            <p className="mb-4 text-sm text-muted-foreground">{t("subscription_invoice.pay.hint")}</p>
            <FormBuilder
                formSchema={fields}
                grids={2}
                data={{ fund_id: "", received_on: new Date(), reference: "", note: "" }}
                api={`/company-subscriptions/invoices/${invoice.id}/pay`}
                mode="create"
                method="POST"
                schema={subscriptionInvoicePaySchema}
                queryKey="company-subscriptions,funds,fund-transactions"
                submitTitle="subscription_invoice.pay.submit"
                successMessage="subscription_invoice.pay.success"
                preventDuplicateSubmit
                onClose={() => onOpenChange(false)}
                onSuccess={() => onOpenChange(false)}
            />
        </MyDialog>
    );
};

export default SubscriptionInvoicePayDialog;
