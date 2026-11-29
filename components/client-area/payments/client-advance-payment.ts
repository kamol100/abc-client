import { z } from "zod";

/** The API's limits (BkashController): smallest advance with nothing due, and the most beyond the dues. */
export const MIN_ADVANCE = 10;
export const MAX_ADVANCE = 25000;

/**
 * Amount rules for a client's own bKash payment. With a due, 1 taka is enough
 * and the limit is the due plus the largest advance; the API checks the same.
 */
export const clientAdvancePaymentSchema = (totalDue: number) => {
  const due = Math.max(0, totalDue);

  return z.object({
    amount: z.coerce
      .number({
        required_error: "wallet.amount.errors.required",
        invalid_type_error: "wallet.amount.errors.required",
      })
      .min(due > 0 ? 1 : MIN_ADVANCE, {
        message: due > 0 ? "wallet.client_advance.errors.min_due" : "wallet.client_advance.errors.min",
      })
      .max(due + MAX_ADVANCE, { message: "wallet.client_advance.errors.max" }),
  });
};

export type ClientAdvancePaymentInput = z.input<ReturnType<typeof clientAdvancePaymentSchema>>;

const pad2 = (value: number): string => value.toString().padStart(2, "0");

/** bKash's invoice reference: the due bills this payment clears, or an advance mark when nothing is due. */
export function advanceInvoiceTrack(dueInvoiceIds: string[], now: Date = new Date()): string {
  if (dueInvoiceIds.length > 0) return dueInvoiceIds.join(",");
  return `ADV-${pad2(now.getHours())}${pad2(now.getMinutes())}`;
}
