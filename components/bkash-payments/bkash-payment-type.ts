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

export const BKASH_PAYMENT_PURPOSES = ["client_invoice", "wallet_recharge", "subscription"] as const;

export const BkashPaymentRowSchema = z
  .object({
    id: z.string(),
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

/** bKash holds the money but the books do not show it yet: staff can record it again. */
export function canRetryBkashPayment(row: Pick<BkashPaymentRow, "status">): boolean {
  return row.status === "needs_review" || row.status === "completed";
}
