import { z } from "zod";
import { normalizeDateOnlyInput } from "@/lib/helper/helper";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import type { ResellerBillRow } from "@/components/reseller-bills/reseller-bill-type";

export type MyBillKind = "subscription" | "wallet_recharge" | "bill";
export type MyBillPaymentMethod = "bkash" | "paystation" | "wallet" | "cash";

/** A bill another account issued to the signed-in one, as GET /my-bills returns it. Money in taka. */
export type MyBillRow = {
    id: string;
    number: string | null;
    kind: MyBillKind;
    title: string | null;
    /** "platform": ISPTIK. "company": the reseller's own company (or parent reseller). */
    issuer: { type: "platform" | "company"; name: string; phone?: string | null; address?: string | null };
    issued_on: string | null;
    due_on: string | null;
    total: number;
    discount: number;
    amount: number;
    paid: number;
    due: number;
    status: string;
    lines: { description: string | null; quantity: number; amount: number; total: number }[];
    payments: { method: MyBillPaymentMethod; amount: number; paid_on: string | null; transaction_id: string | null }[];
    /** The expense this account recorded from the bill; null until someone does. */
    expense: { id: string; number: string | null; status: string | null; amount: number } | null;
    /** What can still be recorded as an expense: the part paid with new money. 0 when none. */
    expense_amount: number;
};

export type MyBillTotals = {
    billed: number;
    paid: number;
    due: number;
    subscription: number;
    wallet_recharge: number;
};

/** "2026-12-01 00:00:00" → "2026-12-01". */
export const billDay = (value?: string | null): string => (value ? value.slice(0, 10) : "—");

/**
 * How an unpaid bill is paid. "wallet": a bill from the reseller's company, from the reseller's
 * wallet. "subscription": a subscription bill, on the Subscription page. Null: nothing to pay here.
 */
export const myBillPayWay = (bill: MyBillRow): "wallet" | "subscription" | null => {
    if (bill.status === "paid" || bill.due <= 0) return null;
    if (bill.kind === "subscription") return "subscription";
    return bill.issuer.type === "company" ? "wallet" : null;
};

/** The bill in the shape the pay-from-wallet dialog reads. */
export const myBillAsResellerBill = (bill: MyBillRow): ResellerBillRow => ({
    id: bill.id,
    trackID: bill.number,
    after_discount_amount: bill.amount,
    amount_paid: bill.paid,
    amount_due: bill.due,
    status: bill.status as ResellerBillRow["status"],
});

/**
 * The bill in the shape the invoice view reads (see buildInvoiceViewModel): the issuer is the
 * merchant, the signed-in account the customer.
 */
export const myBillAsInvoice = (bill: MyBillRow, customerName: string | null, typeName: string): Record<string, unknown> => {
    const lastPayment = bill.payments[bill.payments.length - 1];

    return {
        id: bill.id,
        trackID: bill.number,
        create_date: billDay(bill.issued_on),
        due_date: billDay(bill.due_on),
        status: bill.status,
        note: bill.title,
        issuer: bill.issuer,
        bill_to: { type: "account", name: customerName },
        invoice_type: { name: typeName },
        lines: bill.lines.map((line) => ({
            description: line.description,
            quantity: line.quantity,
            amount: line.amount,
            total_amount: line.total,
        })),
        total_amount: bill.total,
        discount: bill.discount,
        after_discount_amount: bill.amount,
        amount_paid: bill.paid,
        amount_due: bill.due,
        payment_date: lastPayment ? billDay(lastPayment.paid_on) : null,
        transaction_id: lastPayment?.transaction_id ?? null,
    };
};

export const MyBillFilterSchema: FieldConfig[] = [
    {
        type: "dropdown",
        name: "kind",
        placeholder: "my_bill.filter.kind",
        options: [
            { value: "subscription", label: "my_bill.kind.subscription" },
            { value: "wallet_recharge", label: "my_bill.kind.wallet_recharge" },
            { value: "bill", label: "my_bill.kind.bill" },
        ],
    },
    {
        type: "dropdown",
        name: "status",
        placeholder: "my_bill.filter.status",
        options: [
            { value: "due", label: "my_bill.status.due" },
            { value: "paid", label: "my_bill.status.paid" },
        ],
    },
];

const required = (message: string) =>
    z.preprocess(
        (value) => (value === "" || value === null || value === undefined ? undefined : value),
        z.union([z.string(), z.number()], { required_error: message, invalid_type_error: message }),
    );

/** Recording a paid bill as the account's own expense. The amount is the bill's: it is not typed. */
export const myBillExpenseSchema = z.object({
    fund_id: required("my_bill.expense.fund.required"),
    expense_type_id: required("my_bill.expense.type.required"),
    // Sent as YYYY-MM-DD; left out, the API uses the day the bill was paid.
    expense_date: z.preprocess((value) => normalizeDateOnlyInput(value), z.string().optional()),
    voucher: z.string().trim().max(255, { message: "my_bill.expense.voucher.max" }).nullable().optional(),
    note: z.string().trim().max(1000, { message: "my_bill.expense.note.max" }).nullable().optional(),
});
