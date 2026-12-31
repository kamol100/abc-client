import { z } from "zod";
import { normalizeDateOnlyInput } from "@/lib/helper/helper";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

export type SubscriptionInvoicePayment = {
    /** "wallet": from the subscriber's wallet, no new money. "cash": recorded by staff (cash or bank). */
    method: "bkash" | "paystation" | "wallet" | "cash";
    amount: number;
    paid_on: string | null;
    fund: string | null;
    reference: string | null;
    transaction_id: string | null;
    recorded_by: string | null;
};

/** One subscription bill in the platform's books, as GET /company-subscriptions/invoices returns it. */
export type SubscriptionInvoiceRow = {
    id: string;
    number: string | null;
    reference: string | null;
    title: string | null;
    billed_to: {
        type: "company" | "reseller";
        name: string;
        /** For a reseller: the company it belongs to. */
        company: { id: string; name: string } | null;
    };
    issued_on: string | null;
    due_on: string | null;
    amount: number;
    full_amount: number;
    discount: number;
    paid: number;
    status: string;
    overdue: boolean;
    payments: SubscriptionInvoicePayment[];
};

export type SubscriptionInvoiceTotals = {
    billed: number;
    received: number;
    bkash: number;
    /** Received through PayStation (bKash, Nagad or card). Absent on an older API. */
    paystation?: number;
    wallet: number;
    cash: number;
    owed: number;
    /** A count of invoices, not money. */
    overdue: number;
};

export const subscriptionInvoiceDue = (invoice: SubscriptionInvoiceRow): number => Math.max(invoice.amount - invoice.paid, 0);

export const SubscriptionInvoiceFilterSchema: FieldConfig[] = [
    {
        type: "dropdown",
        name: "status",
        placeholder: "subscription_invoice.filter.status",
        options: [
            { value: "due", label: "subscription_invoice.status.due" },
            { value: "overdue", label: "subscription_invoice.status.overdue" },
            { value: "paid", label: "subscription_invoice.status.paid" },
        ],
    },
    {
        type: "dropdown",
        name: "payer",
        placeholder: "subscription_invoice.filter.payer",
        options: [
            { value: "company", label: "subscription_invoice.payer.company" },
            { value: "reseller", label: "subscription_invoice.payer.reseller" },
        ],
    },
    {
        type: "dropdown",
        name: "company_id",
        placeholder: "subscription_invoice.filter.company",
        api: "/dropdown-companies",
        valueMapping: { idKey: "uuid", labelKey: "name" },
    },
];

/** A bill the platform received in cash or by bank. The whole due is received: no amount is typed. */
export const subscriptionInvoicePaySchema = z.object({
    fund_id: z.preprocess(
        (value) => (value === "" || value === null || value === undefined ? undefined : value),
        z.string({
            required_error: "subscription_invoice.pay.fund.required",
            invalid_type_error: "subscription_invoice.pay.fund.required",
        }),
    ),
    // The API takes the day as YYYY-MM-DD; the date field holds a Date.
    received_on: z.preprocess(
        (value) => normalizeDateOnlyInput(value) ?? "",
        z.string().min(1, { message: "subscription_invoice.pay.received_on.required" }),
    ),
    reference: z.string().trim().max(120, { message: "subscription_invoice.pay.reference.max" }).nullable().optional(),
    note: z.string().trim().max(255, { message: "subscription_invoice.pay.note.max" }).nullable().optional(),
});
