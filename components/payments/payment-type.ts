import { z } from "zod";
import { LinkedPaymentChainSchema } from "@/components/wallets/wallet-type";

const ClientRefSchema = z.object({
    id: z.coerce.number(),
    uuid: z.string().nullable().optional(),
    name: z.string(),
    phone: z.string().nullable().optional(),
    current_address: z.string().nullable().optional(),
    pppoe_username: z.string().nullable().optional(),
});

const StaffRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
});

const ZoneRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
});

const FundRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
});

const InvoiceRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string().nullable().optional(),
    trackID: z.string().nullable().optional(),
});

/** The reseller that paid (a wallet recharge, a reseller bill). The API sends null when a client paid. */
const BillToRefSchema = z.object({
    type: z.string(),
    id: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
});

const PaymentTypeRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
});

export type ClientRef = z.infer<typeof ClientRefSchema>;
export type StaffRef = z.infer<typeof StaffRefSchema>;
export type FundRef = z.infer<typeof FundRefSchema>;

export const PaymentRowSchema = z.object({
    id: z.coerce.number(),
    pid: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    amount: z.coerce.number(),
    discount: z.coerce.number().nullable().optional(),
    partial_amount: z.coerce.number().nullable().optional(),
    status: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
    payment_date: z.string().nullable().optional(),
    due_date: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    transaction_id: z.string().nullable().optional(),
    /** The gateway or bank transaction id, as the API names it. */
    transactionID: z.string().nullable().optional(),
    reference: z.string().nullable().optional(),
    client_id: z.coerce.number().nullable().optional(),
    client: ClientRefSchema.nullable().optional(),
    bill_to: BillToRefSchema.nullable().optional(),
    staff: StaffRefSchema.nullable().optional(),
    zone: ZoneRefSchema.nullable().optional(),
    fund: FundRefSchema.nullable().optional(),
    invoice: InvoiceRefSchema.nullable().optional(),
    fund_id: z.coerce.number().nullable().optional(),
    // null: ordinary collection. "wallet_recharge": advance into a client wallet.
    // "wallet": a bill settled from the wallet balance (no fund, no new money).
    // "reseller_wallet": a reseller's client bill settled from the reseller wallet
    // (no fund; the reseller's income).
    source: z.string().nullable().optional(),
    payment_type: PaymentTypeRefSchema.nullable().optional(),
    payment_type_id: z.coerce.number().nullable().optional(),
    /** What deleting this payment takes with it (fund transaction, wallet entry, invoice). */
    linked: LinkedPaymentChainSchema.nullable().optional(),
}).passthrough();

export type PaymentRow = z.infer<typeof PaymentRowSchema>;

/** Paid out of a wallet balance: the payment has no fund. */
export const isWalletPaid = (source: string | null | undefined): boolean =>
    source === "wallet" || source === "reseller_wallet";


