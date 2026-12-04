"use client";

import { createContext, useContext } from "react";
import type { InvoiceRow } from "@/components/invoices/invoice-type";
import type { TicketRow } from "@/components/tickets/ticket-type";

/**
 * Row actions that normally leave the page (edit an invoice, open a ticket) ask this first.
 * Inside the client workspace they open in a dialog, so the staff member never loses the client.
 */
export type InPageActions = {
    editInvoice?: (invoice: InvoiceRow) => void;
    openTicket?: (ticket: TicketRow) => void;
};

export const InPageActionsContext = createContext<InPageActions | null>(null);

/** Null outside the client workspace: the row actions keep their links. */
export function useInPageActions(): InPageActions | null {
    return useContext(InPageActionsContext);
}
