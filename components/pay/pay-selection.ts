import { toNumber } from "@/lib/helper/helper";
import type { ClientPaymentData, InvoiceDueItem } from "@/types/pay-types";

/**
 * What the pay page pays: the customer ticks whole connections or single bills, and one bKash
 * payment covers them. Money is added up in paisa, so a total never drifts by a fraction.
 */

/** Taka (number or string from the API) as whole paisa. */
export const toPaisa = (value: number | string | null | undefined): number => Math.round(toNumber(value) * 100);

/** What a bill still owes, in paisa: the API's `remaining`, else the total after discount less what was paid. */
export function billDuePaisa(bill: InvoiceDueItem): number {
    const due =
        bill.remaining != null ? toPaisa(bill.remaining) : toPaisa(bill.after_discount_amount) - toPaisa(bill.amount_paid);
    return Math.max(due, 0);
}

/** The bills of a connection that can still be paid. */
export const payableBills = (connection: ClientPaymentData): InvoiceDueItem[] =>
    connection.invoice.filter((bill) => billDuePaisa(bill) > 0);

/** The connection the page was opened for, then the customer's other connections. */
export const connectionsOf = (data: ClientPaymentData): ClientPaymentData[] => [data, ...(data.connections ?? [])];

export type PaySelection = {
    /** Paisa. */
    total: number;
    /** Selected bills, in the order shown. */
    bills: InvoiceDueItem[];
    /** Connections with at least one selected bill, each with its selected due in paisa. */
    connections: Array<{ connection: ClientPaymentData; due: number; bills: InvoiceDueItem[] }>;
};

/** The ticked bills (by invoice id) of the listed connections, and what they add up to. */
export function paySelection(connections: ClientPaymentData[], selectedIds: readonly string[]): PaySelection {
    const selected = new Set(selectedIds);
    const result: PaySelection = { total: 0, bills: [], connections: [] };

    for (const connection of connections) {
        const bills = payableBills(connection).filter((bill) => selected.has(bill.id));
        if (bills.length === 0) continue;
        const due = bills.reduce((sum, bill) => sum + billDuePaisa(bill), 0);
        result.total += due;
        result.bills.push(...bills);
        result.connections.push({ connection, due, bills });
    }

    return result;
}

/** bKash keeps the bill numbers as the payment's reference, which has a length limit. */
export function invoiceReference(bills: InvoiceDueItem[], maxLength = 200): string {
    const reference = bills.map((bill) => bill.invoice_id).join(",");
    return reference.slice(0, maxLength);
}
