import { z } from "zod";
import type { ApiResponse } from "@/hooks/use-api-query";
import { calculateInvoiceTotals, toApiDateString, toNumber } from "@/lib/helper/helper";

const toDate = (value: unknown): Date | undefined => {
    if (!value) return undefined;
    if (value instanceof Date) return value;
    if (typeof value === "string" || typeof value === "number") {
        const parsed = new Date(value);
        if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return undefined;
};

const createDateValueSchema = (requiredKey: string) =>
    z.preprocess(
        (value) => toDate(value),
        z.date({
            required_error: requiredKey,
            invalid_type_error: requiredKey,
        }),
    );

const OptionalDateValueSchema = z.preprocess(
    (value) => {
        if (value === null || value === undefined || value === "") return undefined;
        return toDate(value);
    },
    z.date().optional(),
);

const ClientRefSchema = z.object({
    id: z.coerce.number(),
    uuid: z.string().nullable().optional(),
    sid: z.union([z.number(), z.string()]).nullable().optional(),
    name: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    pppoe_username: z.string().nullable().optional(),
    current_address: z.string().nullable().optional(),
});

const ZoneRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string().nullable().optional(),
});

export const InvoiceTypeRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string().nullable().optional(),
    /** System id of the type; stays the same when the company renames it. */
    sid: z.coerce.number().nullable().optional(),
});

/** System id and default name of the "Wallet recharge" invoice type (backend ClientWalletLedger). */
export const WALLET_RECHARGE_INVOICE_TYPE_SID = 3;
const WALLET_RECHARGE_INVOICE_TYPE_NAME = "wallet recharge";

/** An advance payment receipt: the money that went into the client's wallet. */
export function isWalletRechargeInvoice(invoice: {
    invoice_type?: { sid?: number | null; name?: string | null } | null;
}): boolean {
    const type = invoice.invoice_type;
    if (!type) return false;
    if (type.sid != null) return Number(type.sid) === WALLET_RECHARGE_INVOICE_TYPE_SID;

    // Older API answers have no sid: fall back to the default name.
    return type.name?.trim().toLowerCase() === WALLET_RECHARGE_INVOICE_TYPE_NAME;
}

const FundRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string().nullable().optional(),
});

/** Who an invoice is billed to. `company` is a subscription invoice and is never created by hand. */
export const InvoiceBillToTypeSchema = z.enum(["client", "reseller", "company"]);
export type InvoiceBillToType = z.infer<typeof InvoiceBillToTypeSchema>;

/** The party an invoice is billed to, as the API returns it. */
const BillToRefSchema = z.object({
    type: z.string().nullable().optional(),
    id: z.coerce.number().nullable().optional(),
    uuid: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    address: z.string().nullable().optional(),
});

export type BillToRef = z.infer<typeof BillToRefSchema>;
export type ClientRef = z.infer<typeof ClientRefSchema>;
export type ZoneRef = z.infer<typeof ZoneRefSchema>;
export type InvoiceTypeRef = z.infer<typeof InvoiceTypeRefSchema>;
export type FundRef = z.infer<typeof FundRefSchema>;
export const InvoiceStatusSchema = z.enum(["due", "paid", "partial_paid"]);
export const InvoiceRowStatusSchema = z.enum(["due", "paid", "partial", "partial_paid"]);
export const InvoicePayStatusSchema = z.enum(["paid", "partial_paid"]);

/** MySQL TEXT stores 65,535 bytes. Multibyte UTF-8 (Bengali, emoji) uses more than one byte per character. */
export const MYSQL_TEXT_MAX_BYTES = 65_535;

export const invoiceNoteFitsMysqlText = (value: unknown): boolean => {
    if (value == null || value === "") return true;
    if (typeof value !== "string") return false;
    return new TextEncoder().encode(value).length <= MYSQL_TEXT_MAX_BYTES;
};

export const InvoiceReportsSchema = z.object({
    total_amount: z.coerce.number().nullable().optional(),
    discount: z.coerce.number().nullable().optional(),
    after_discount_amount: z.coerce.number().nullable().optional(),
    amount_paid: z.coerce.number().nullable().optional(),
});

/**
 * The staff Advance Payment that cleared a bill from the wallet, for the print. One
 * payment can clear several bills; each of them carries the whole payment.
 * bill - previous_advance - received = due - advance_left.
 */
export const InvoiceAdvancePaymentSchema = z.object({
    /** The money that came in. */
    received: z.coerce.number(),
    /** What the wallet already held before it. */
    previous_advance: z.coerce.number().default(0),
    /** What the bills it cleared had to pay then. */
    bill: z.coerce.number(),
    /** What those bills still have to pay. */
    due: z.coerce.number().default(0),
    /** What the payment left in the wallet. */
    advance_left: z.coerce.number().default(0),
    /** The trackIDs of the bills it cleared. */
    invoices: z.array(z.string()).default([]),
});

export type InvoiceAdvancePayment = z.infer<typeof InvoiceAdvancePaymentSchema>;

export const InvoiceRowSchema = z.object({
    id: z.coerce.number().nullable().optional(),
    uuid: z.string().nullable().optional(),
    trackID: z.string().nullable().optional(),
    create_date: z.string().nullable().optional(),
    due_date: z.string().nullable().optional(),
    amount: z.coerce.number().nullable().optional(),
    total_amount: z.coerce.number().nullable().optional(),
    after_discount_amount: z.coerce.number().nullable().optional(),
    amount_paid: z.coerce.number().nullable().optional(),
    /** Taken from the client's advance when the bill was made; already off the amounts above. */
    advance_amount: z.coerce.number().nullable().optional(),
    /** The bill before the advance was taken off. */
    bill_amount: z.coerce.number().nullable().optional(),
    /** The newest payment on the bill, 0 when there is none. The receipt shows it as paid this time. */
    last_payment_amount: z.coerce.number().nullable().optional(),
    /** When that newest payment was made (ISO 8601), null when there is none. The receipt prints it. */
    last_payment_at: z.string().nullable().optional(),
    /**
     * What the client still holds in the wallet (advance), at the time of loading. The
     * list sends it with every row, because the print opens straight from a row.
     */
    wallet_balance: z.coerce.number().nullable().optional(),
    /** Set on a bill cleared by a staff Advance Payment; the basic print shows that payment. */
    advance_payment: InvoiceAdvancePaymentSchema.nullable().optional(),
    discount: z.coerce.number().nullable().optional(),
    line_total_discount: z.coerce.number().nullable().optional(),
    /** Bill discount plus line discounts. */
    total_discount: z.coerce.number().nullable().optional(),
    /** What is still owed on the bill. */
    amount_due: z.coerce.number().nullable().optional(),
    /** The staff member who made the bill. */
    create_by: z.object({ id: z.coerce.number(), name: z.string().nullable().optional() }).nullable().optional(),
    partial_amount: z.coerce.number().nullable().optional(),
    fund_id: z.coerce.number().nullable().optional(),
    payment_date: z.string().nullable().optional(),
    status: InvoiceRowStatusSchema.nullable().optional(),
    confirmation_sms: z.coerce.number().nullable().optional(),
    note: z.string().nullable().optional(),
    client: ClientRefSchema.nullable().optional(),
    bill_to_type: z.string().nullable().optional(),
    bill_to: BillToRefSchema.nullable().optional(),
    zone: ZoneRefSchema.nullable().optional(),
    invoice_type: InvoiceTypeRefSchema.nullable().optional(),
    fund: FundRefSchema.nullable().optional(),
}).passthrough();

export type InvoiceReports = z.infer<typeof InvoiceReportsSchema>;
export type InvoiceRow = z.infer<typeof InvoiceRowSchema>;

export const InvoiceLineSchema = z.object({
    description: z.string().trim().min(1, {
        message: "invoice.line.description.errors.required",
    }),
    amount: z.coerce.number().gt(0, {
        message: "invoice.line.amount.errors.min",
    }),
    quantity: z.coerce.number().int().gt(0, {
        message: "invoice.line.quantity.errors.min",
    }),
    total_amount: z.coerce.number().min(0, {
        message: "invoice.line.total_amount.errors.min",
    }).default(0),
    discount: z.coerce.number().min(0, {
        message: "invoice.line.discount.errors.min",
    }).default(0),
    order: z.coerce.number().optional(),
    uuid: z.string().nullable().optional(),
}).passthrough();

const InvoiceFormSchemaBase = z.object({
    create_date: createDateValueSchema("invoice.create_date.errors.required"),
    due_date: createDateValueSchema("invoice.due_date.errors.required"),
    invoice_type_id: z.coerce.number({
        required_error: "invoice.invoice_type.errors.required",
        invalid_type_error: "invoice.invoice_type.errors.required",
    }).min(1, { message: "invoice.invoice_type.errors.required" }),
    // Empty means a client invoice, which is every invoice made before this field existed.
    bill_to_type: z.preprocess(
        (value) => (value === "reseller" ? "reseller" : "client"),
        z.enum(["client", "reseller"]),
    ),
    // The reseller, when the invoice is billed to one.
    bill_to_id: z.coerce.number().nullable().optional(),
    client_id: z.preprocess(
        (value) => (value === null || value === undefined || value === "" ? 0 : value),
        z.coerce.number({ invalid_type_error: "invoice.client.errors.required" }),
    ),
    discount: z.coerce.number().min(0).default(0),
    status: InvoiceStatusSchema.default("due"),
    partial_amount: z.coerce.number().min(0).optional().default(0),
    fund_id: z.coerce.number().nullable().optional(),
    payment_date: OptionalDateValueSchema,
    confirmation_sms: z.coerce.number().int().min(0).max(1).default(0),
    note: z.string().nullable().optional().default(""),
    lines: z.array(InvoiceLineSchema).min(1, {
        message: "invoice.lines.errors.required",
    }),
    // Create only: take what the client's advance (wallet) can cover off the new bill.
    use_wallet: z.boolean().optional(),
});

export const InvoiceFormSchema = InvoiceFormSchemaBase
    .superRefine((values, ctx) => {
        if (values.bill_to_type === "reseller") {
            if (toNumber(values.bill_to_id) < 1) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["bill_to_id"],
                    message: "invoice.bill_to.reseller.errors.required",
                });
            }
        } else if (toNumber(values.client_id) < 1) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["client_id"],
                message: "invoice.client.errors.required",
            });
        }

        if ((values.status === "paid" || values.status === "partial_paid") && !values.fund_id) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["fund_id"],
                message: "invoice.fund.errors.required",
            });
        }

        if (values.status === "partial_paid" && toNumber(values.partial_amount) <= 0) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["partial_amount"],
                message: "invoice.partial_amount.errors.min",
            });
        }

        if (!invoiceNoteFitsMysqlText(values.note)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["note"],
                message: "invoice.note.errors.max_bytes",
            });
        }
    })
    .transform((values) => {
        const normalizedLines = values.lines.map((line, index) => {
            const amount = toNumber(line.amount);
            const quantity = Math.max(1, Math.trunc(toNumber(line.quantity) || 1));
            return {
                description: line.description.trim(),
                amount,
                quantity,
                total_amount: amount * quantity,
                discount: toNumber(line.discount),
                order: line.order ?? index,
                uuid: line.uuid ?? null,
            };
        });
        const totals = calculateInvoiceTotals(normalizedLines, values.discount);
        const forReseller = values.bill_to_type === "reseller";
        // A client invoice is sent exactly as before; the payer fields go only with a reseller invoice.
        const payer = forReseller
            ? { client_id: null, bill_to_type: "reseller" as const, bill_to_id: toNumber(values.bill_to_id) }
            : { client_id: toNumber(values.client_id) };

        return {
            create_date: toApiDateString(values.create_date, "dmy") ?? "",
            due_date: toApiDateString(values.due_date, "dmy") ?? "",
            invoice_type_id: toNumber(values.invoice_type_id),
            ...payer,
            discount: toNumber(values.discount),
            status: values.status,
            partial_amount:
                values.status === "partial_paid" ? toNumber(values.partial_amount) : 0,
            fund_id:
                values.status === "paid" || values.status === "partial_paid"
                    ? (toNumber(values.fund_id) || null)
                    : null,
            payment_date:
                values.status === "paid" || values.status === "partial_paid"
                    ? toApiDateString(values.payment_date, "dmy")
                    : null,
            // The confirmation SMS goes to a client; a reseller invoice has none.
            confirmation_sms: forReseller ? 0 : toNumber(values.confirmation_sms),
            // Sent only when ticked: a client's advance pays a client's bill only.
            ...(!forReseller && values.use_wallet === true ? { use_wallet: true } : {}),
            note: values.note ?? "",
            lines: normalizedLines,
            total_amount: totals.sub_total,
            line_total_discount: totals.line_total_discount,
            after_discount_amount: totals.after_discount_amount,
        };
    });

const InvoicePayloadLineSchema = z.object({
    description: z.string().trim().min(1),
    amount: z.coerce.number().gt(0),
    quantity: z.coerce.number().int().gt(0),
    total_amount: z.coerce.number().min(0).default(0),
    discount: z.coerce.number().min(0).default(0),
    order: z.coerce.number().optional(),
    uuid: z.string().nullable().optional(),
});

export const InvoicePayloadSchema = z.object({
    create_date: z.string().min(1),
    due_date: z.string().min(1),
    invoice_type_id: z.coerce.number().min(1),
    client_id: z.coerce.number().min(1),
    discount: z.coerce.number().min(0).default(0),
    status: InvoiceStatusSchema,
    partial_amount: z.coerce.number().min(0).default(0),
    fund_id: z.coerce.number().nullable().optional(),
    payment_date: z.string().nullable().optional(),
    confirmation_sms: z.coerce.number().int().min(0).max(1).default(0),
    note: z.string().nullable().optional(),
    lines: z.array(InvoicePayloadLineSchema).min(1),
    total_amount: z.coerce.number().min(0),
    line_total_discount: z.coerce.number().min(0),
    after_discount_amount: z.coerce.number(),
}).superRefine((values, ctx) => {
    if ((values.status === "paid" || values.status === "partial_paid") && !values.fund_id) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["fund_id"],
            message: "invoice.fund.errors.required",
        });
    }

    if (values.status === "partial_paid" && toNumber(values.partial_amount) <= 0) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["partial_amount"],
            message: "invoice.partial_amount.errors.min",
        });
    }
});

export const InvoiceDetailSchema = InvoiceRowSchema.extend({
    client_id: z.coerce.number().nullable().optional(),
    invoice_type_id: z.coerce.number().nullable().optional(),
    fund_id: z.coerce.number().nullable().optional(),
    payment_date: z.string().nullable().optional(),
    partial_amount: z.coerce.number().nullable().optional(),
    confirmation_sms: z.coerce.number().nullable().optional(),
    transaction_id: z.string().nullable().optional(),
    reference: z.string().nullable().optional(),
    amount_due: z.coerce.number().nullable().optional(),
    total_discount: z.coerce.number().nullable().optional(),
    lines: z.array(InvoiceLineSchema).default([]),
}).passthrough();

/** A payment date from the DatePicker (a Date) or the API (a string), as Y-m-d in local time. */
const paymentDateSchema = z.preprocess(
    (val) => {
        if (val instanceof Date) return toApiDateString(val) ?? "";
        if (typeof val === "string") return val;
        return val;
    },
    z.string({
        required_error: "invoice.pay.payment_date.errors.required",
        invalid_type_error: "invoice.pay.payment_date.errors.required",
    }).min(1, { message: "invoice.pay.payment_date.errors.required" }),
);

export const InvoicePaySchema = z.object({
    fund_id: z.coerce.number({
        required_error: "invoice.pay.fund.errors.required",
        invalid_type_error: "invoice.pay.fund.errors.required",
    }).min(1, { message: "invoice.pay.fund.errors.required" }),
    payment_date: paymentDateSchema,
    status: InvoicePayStatusSchema.default("paid"),
    partial_amount: z.coerce.number().optional(),
    transaction_id: z.string().trim().nullable().optional(),
    reference: z.string().trim().nullable().optional(),
    note: z.string().trim().nullable().optional(),
}).superRefine((values, ctx) => {
    if (values.status === "partial_paid" && toNumber(values.partial_amount) <= 0) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["partial_amount"],
            message: "invoice.pay.partial_amount.errors.min",
        });
    }
});

export const InvoiceDiscountSchema = z.object({
    discount_amount: z.coerce.number({
        required_error: "invoice.discount_dialog.discount_amount.errors.required",
        invalid_type_error: "invoice.discount_dialog.discount_amount.errors.required",
    }).gt(0, {
        message: "invoice.discount_dialog.discount_amount.errors.min",
    }),
});

export type InvoiceLine = z.infer<typeof InvoiceLineSchema>;
export type InvoiceFormState = z.infer<typeof InvoiceFormSchemaBase>;
export type InvoiceFormInput = z.input<typeof InvoiceFormSchema>;
export type InvoiceFormValues = z.output<typeof InvoiceFormSchema>;
export type InvoicePayload = z.output<typeof InvoicePayloadSchema>;
export type InvoiceDetail = z.infer<typeof InvoiceDetailSchema>;
const BulkPayResponseSchema = z.union([
    z.array(z.record(z.unknown())),
    z.object({ data: z.array(z.record(z.unknown())) }).transform(({ data }) => data),
]).catch([]);

/**
 * The bulk-pay response is display-only and keys invoices by uuid under `id`.
 * It is deliberately not run through InvoiceDetailSchema, whose form rules
 * (e.g. line amount > 0) would silently drop paid invoices from the receipt.
 */
export const toPaidInvoices = (response: unknown): InvoiceDetail[] =>
    BulkPayResponseSchema.parse(response).flatMap((item) => {
        const parsed = InvoiceRowSchema.safeParse({ ...item, uuid: item.id, id: undefined });
        if (!parsed.success || parsed.data.status === "due") return [];
        const lines = Array.isArray(item.lines) ? item.lines : [];
        return [{ ...parsed.data, lines } as InvoiceDetail];
    });

export type InvoicePayFormInput = z.input<typeof InvoicePaySchema>;
export type InvoicePayInput = z.infer<typeof InvoicePaySchema>;
export type InvoiceDiscountInput = z.infer<typeof InvoiceDiscountSchema>;

export type InvoiceListPayload = {
    data: InvoiceRow[];
    pagination: Pagination;
    reports?: InvoiceReports | null;
};

export type InvoiceListApiResponse = ApiResponse<InvoiceListPayload>;


export const BulkInvoicePaySchema = z.object({
    invoice_ids: z.array(z.string()).min(1),
    // Empty is allowed here: no fund is needed when the client's advance covers the
    // bills. The dialog asks for one whenever money is collected.
    fund_id: z.preprocess(
        (value) => (value === "" || value == null ? undefined : value),
        z.coerce
            .number({ invalid_type_error: "invoice.bulk_pay.fund.errors.required" })
            .min(1, { message: "invoice.bulk_pay.fund.errors.required" })
            .optional(),
    ),
    // Take what the client's advance (wallet) can cover first; the payment is for the rest.
    use_wallet: z.boolean().optional(),
    // The collector's tick: false sends no "payment received" SMS for this collection.
    payment_sms: z.boolean().optional(),
    payment_date: paymentDateSchema,
    status: z.enum(["paid", "partial"]),
    partial_amount: z.coerce.number().min(0),
    note: z.string().nullable().optional(),
});

export type BulkInvoicePayFormInput = z.input<typeof BulkInvoicePaySchema>;
export type BulkInvoicePayInput = z.infer<typeof BulkInvoicePaySchema>;
