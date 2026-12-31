import { z } from "zod";

export const BKASH_PAYMENT_STATUSES = [
  "created",
  "completed",
  "recorded",
  "failed",
  "cancelled",
  "expired",
  "needs_review",
] as const;

export const BKASH_PAYMENT_PURPOSES = ["client_invoice", "wallet_recharge", "subscription", "hotspot_voucher"] as const;

export const BkashPaymentRowSchema = z
  .object({
    id: z.string(),
    /** "bkash" or "paystation"; payment_method is what the payer chose on PayStation. */
    provider: z.string().optional(),
    payment_method: z.string().nullable().optional(),
    payment_id: z.string(),
    trx_id: z.string().nullable().optional(),
    purpose: z.enum(BKASH_PAYMENT_PURPOSES),
    status: z.enum(BKASH_PAYMENT_STATUSES),
    money_received: z.boolean(),
    amount: z.coerce.number(),
    paid_amount: z.coerce.number().nullable().optional(),
    payer_account: z.string().nullable().optional(),
    client: z
      .object({
        id: z.string(),
        name: z.string().nullable().optional(),
        pppoe_username: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
    /** The reseller the payment belongs to; the payer of a reseller's own wallet recharge. */
    reseller: z
      .object({
        id: z.string(),
        name: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
    merchant_invoice_number: z.string().nullable().optional(),
    error: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    completed_at: z.string().nullable().optional(),
    recorded_at: z.string().nullable().optional(),
  })
  .passthrough();

export type BkashPaymentRow = z.infer<typeof BkashPaymentRowSchema>;
export type BkashPaymentStatus = BkashPaymentRow["status"];

/** Amount per status for the filtered list (all pages), from `GET bkash-payments` as `data.reports`. */
export const BkashPaymentReportsSchema = z.object(
  Object.fromEntries(BKASH_PAYMENT_STATUSES.map((status) => [status, z.coerce.number().default(0)])) as Record<
    BkashPaymentStatus,
    z.ZodDefault<z.ZodNumber>
  >,
);

export type BkashPaymentReports = z.infer<typeof BkashPaymentReportsSchema>;

/** bKash dropped the payment ID after 24 hours and no money moved: staff may delete it. */
export function canDeleteBkashPayment(row: Pick<BkashPaymentRow, "status">): boolean {
  return row.status === "expired";
}

/** bKash holds the money but the books do not show it yet: staff can record it again. */
export function canRetryBkashPayment(row: Pick<BkashPaymentRow, "status">): boolean {
  return row.status === "needs_review" || row.status === "completed";
}
