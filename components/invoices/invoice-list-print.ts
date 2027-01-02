import type { TFunction } from "i18next";
import type { PrintReportConfig } from "@/components/data-table/print/print-report-types";
import { invoiceListParams } from "@/components/invoices/invoice-filter-schema";
import type { InvoiceRow } from "@/components/invoices/invoice-type";

/** The client, or the reseller a reseller bill is for, as the list shows it. */
function billedName(row: InvoiceRow, t: TFunction): string | null {
    if (row.bill_to_type === "reseller") {
        const name = row.bill_to?.name?.trim();
        return name ? `${name} (${t("payment.reseller.label")})` : null;
    }
    return row.client?.name ?? null;
}

function statusLabel(status: string | null | undefined, t: TFunction): string {
    const value = status ?? "due";
    const key = value === "partial_paid" ? "partial" : value;
    return t(`invoice.filter.status_${key}`, { defaultValue: value.replace("_", " ") });
}

/**
 * Print on the invoices list (not the receipt print, see invoice-print-config.ts). Bill total,
 * discount, paid and due are extras next to the list's amount (after discount).
 */
export const INVOICE_PRINT_REPORT: PrintReportConfig<InvoiceRow> = {
    id: "invoices",
    title: "invoice.list_report_title",
    url: "invoices",
    dateField: "create_date",
    params: invoiceListParams,
    columns: [
        { id: "track_id", label: "invoice.invoice_id", listColumn: "trackID", value: (row) => row.trackID },
        { id: "create_date", label: "invoice.date_created", listColumn: "create_date", value: (row) => row.create_date },
        { id: "due_date", label: "invoice.date_due", listColumn: "due_date", value: (row) => row.due_date },
        { id: "type", label: "invoice.type.label", listColumn: "invoice_type.name", groupable: true, value: (row) => row.invoice_type?.name },
        { id: "client", label: "invoice.client.label", listColumn: "client.name", value: billedName },
        { id: "pppoe", label: "payment.pppoe_id", value: (row) => row.client?.pppoe_username },
        { id: "phone", label: "common.phone", value: (row) => row.client?.phone },
        { id: "zone", label: "invoice.zone", listColumn: "zone.name", groupable: true, value: (row) => row.zone?.name },
        { id: "created_by", label: "invoice.filter.created_by", groupable: true, value: (row) => row.create_by?.name },
        { id: "note", label: "invoice.note.label", listColumn: "note", wrap: true, value: (row) => row.note },
        { id: "status", label: "invoice.status.label", listColumn: "status", groupable: true, value: (row, t) => statusLabel(row.status, t) },
        { id: "bill_total", label: "invoice.reports.sub_total", money: true, value: (row) => row.total_amount },
        { id: "discount", label: "invoice.reports.discount", money: true, value: (row) => row.total_discount },
        {
            id: "amount",
            label: "invoice.amount.label",
            listColumn: "after_discount_amount",
            money: true,
            value: (row) => row.after_discount_amount ?? row.total_amount,
        },
        { id: "paid", label: "invoice.reports.paid", money: true, value: (row) => row.amount_paid },
        { id: "due", label: "invoice.reports.due", money: true, value: (row) => row.amount_due },
    ],
};
