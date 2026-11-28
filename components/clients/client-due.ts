import { toNumber } from "@/lib/helper/helper";
import type { InvoiceDueItem } from "@/components/clients/client-type";

/**
 * What is still to pay on one invoice: the bill after its discounts, less what was
 * already paid. `total_amount` is the bill before discounts and payments, so it is
 * never the due amount.
 */
export const invoiceDueBalance = (
    invoice: Pick<InvoiceDueItem, "after_discount_amount" | "amount_paid">,
): number =>
    Math.max(toNumber(invoice.after_discount_amount) - toNumber(invoice.amount_paid), 0);

/** What the client still has to pay over all of their unpaid invoices. */
export const clientTotalDue = (invoices: InvoiceDueItem[] | null | undefined): number =>
    (invoices ?? []).reduce((sum, invoice) => sum + invoiceDueBalance(invoice), 0);
