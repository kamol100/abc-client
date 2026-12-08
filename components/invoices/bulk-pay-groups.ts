import type { InvoiceDueItem, LinkedClient } from "@/components/clients/client-type";
import { connectionIdentity } from "@/components/clients/linked/client-linked-type";
import type { InvoiceDetail } from "@/components/invoices/invoice-type";
import { toNumber } from "@/lib/helper/helper";

/**
 * The staff "Pay Invoices" dialog for a customer with linked connections: the bills are
 * grouped by connection. Each connection keeps its own advance, and gets its own receipt.
 */

export type PayGroup = {
    /** "own" for the client the dialog was opened for, else the linked client's id. */
    key: string;
    own: boolean;
    name: string;
    /** "Client ID · PPPoE username". */
    identity: string;
    /** Package and address, for telling connections apart. */
    details: string;
    /** The advance this connection holds, in whole taka (0 for a reseller's staff). */
    wallet: number;
    /** Its unpaid bills, as the API sent them. */
    invoices: InvoiceDueItem[];
    uuids: string[];
};

/** Whole taka only, as the API takes an advance. */
const wholeTaka = (value: number | null | undefined): number => Math.floor(Math.max(toNumber(value), 0));

/** What a bill still owes, in paisa. */
const duePaisa = (bill: InvoiceDueItem): number =>
    Math.max(Math.round(bill.after_discount_amount * 100) - Math.round(bill.amount_paid * 100), 0);

export function buildPayGroups(input: {
    own: { name: string; identity: string; invoiceDue: InvoiceDueItem[]; walletBalance?: number | null };
    linked: LinkedClient[];
    usesWallet: boolean;
}): PayGroup[] {
    const own: PayGroup = {
        key: "own",
        own: true,
        name: input.own.name,
        identity: input.own.identity,
        details: "",
        wallet: input.usesWallet ? wholeTaka(input.own.walletBalance) : 0,
        invoices: input.own.invoiceDue,
        uuids: input.own.invoiceDue.map((bill) => bill.uuid),
    };

    const ownUuids = new Set(own.uuids);
    const linked = input.linked.map((connection): PayGroup => {
        const invoices = (connection.invoiceDue ?? []).filter((bill) => !ownUuids.has(bill.uuid));
        return {
            key: connection.id,
            own: false,
            name: connection.name,
            identity: connectionIdentity(connection),
            details: [connection.package?.name, connection.current_address].filter(Boolean).join(" · "),
            wallet: input.usesWallet ? wholeTaka(connection.wallet_balance) : 0,
            invoices,
            uuids: invoices.map((bill) => bill.uuid),
        };
    });

    return [own, ...linked];
}

/**
 * The advance the ticked bills can use. Each connection's advance pays only that connection's
 * own bills, in whole taka: what it holds, or what its ticked bills owe, whichever is less.
 *
 * `invoices` are the bills as the dialog shows them (a discount given there lowers a due).
 */
export function advanceUse(
    groups: PayGroup[],
    invoices: InvoiceDueItem[],
    selectedIds: readonly string[],
): { available: number; used: number } {
    const selected = new Set(selectedIds);
    const byUuid = new Map(invoices.map((bill) => [bill.uuid, bill]));
    let available = 0;
    let used = 0;

    for (const group of groups) {
        const duePaisaTotal = group.uuids.reduce((sum, uuid) => {
            const bill = selected.has(uuid) ? byUuid.get(uuid) : undefined;
            return bill ? sum + duePaisa(bill) : sum;
        }, 0);
        if (duePaisaTotal <= 0) continue;
        available += group.wallet;
        used += Math.min(group.wallet, Math.floor(duePaisaTotal / 100));
    }

    return { available, used };
}

/** The paid bills split by client, in the order paid: each connection prints its own receipt. */
export function receiptsByClient(paid: InvoiceDetail[]): InvoiceDetail[][] {
    const byClient = new Map<string, InvoiceDetail[]>();
    for (const invoice of paid) {
        const key = String(invoice.client?.uuid ?? invoice.client?.id ?? "");
        byClient.set(key, [...(byClient.get(key) ?? []), invoice]);
    }
    return [...byClient.values()];
}
