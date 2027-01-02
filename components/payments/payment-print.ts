import type { TFunction } from "i18next";
import type { PrintReportConfig } from "@/components/data-table/print/print-report-types";
import { scopePaymentParams } from "@/components/payments/payment-filter-schema";
import { isWalletPaid, type PaymentRow } from "@/components/payments/payment-type";

/** Who paid: the client, or else the reseller, as the list shows it. */
function payerName(row: PaymentRow, t: TFunction): string | null {
    const reseller = row.bill_to?.type === "reseller" ? row.bill_to.name?.trim() ?? "" : "";
    if (row.client || reseller === "") return row.client?.name ?? null;
    return `${reseller} (${t("payment.reseller.label")})`;
}

function statusLabel(status: string | null | undefined, t: TFunction): string {
    const value = status ?? "paid";
    const key = value === "partial_paid" ? "partial" : value;
    return t(`invoice.filter.status_${key}`, { defaultValue: value.replace("_", " ") });
}

/**
 * Print on the payments list. Without "view all payments" the report holds only the staff
 * member's own collections, as the list does.
 */
export function paymentPrintReport({
    canViewAllPayments,
    ownStaffId,
}: {
    canViewAllPayments: boolean;
    ownStaffId?: string | number | null;
}): PrintReportConfig<PaymentRow> {
    return {
        id: "payments",
        title: "payment.list_report_title",
        url: "payments",
        dateField: "payment_date",
        params: (params) => scopePaymentParams(params, canViewAllPayments, ownStaffId),
        columns: [
            { id: "pid", label: "payment.pid.label", listColumn: "pid", value: (row) => row.pid },
            { id: "invoice", label: "invoice.invoice_id", listColumn: "invoice.trackID", value: (row) => row.invoice?.trackID },
            { id: "payment_date", label: "payment.payment_date.label", listColumn: "payment_date", value: (row) => row.payment_date },
            { id: "payer", label: "payment.client.label", listColumn: "client.name", value: payerName },
            { id: "pppoe", label: "payment.pppoe_id", value: (row) => row.client?.pppoe_username },
            { id: "phone", label: "common.phone", value: (row) => row.client?.phone },
            { id: "zone", label: "zone.name.label", listColumn: "zone.name", groupable: true, value: (row) => row.zone?.name },
            { id: "collector", label: "payment.collect_by.label", listColumn: "staff.name", groupable: true, value: (row) => row.staff?.name },
            {
                id: "fund",
                label: "payment.fund.label",
                listColumn: "fund.name",
                groupable: true,
                value: (row, t) => row.fund?.name ?? (isWalletPaid(row.source) ? t("payment.wallet_source") : null),
            },
            { id: "transaction", label: "payment.transaction_id.label", value: (row) => row.transactionID },
            { id: "reference", label: "payment.reference.label", value: (row) => row.reference },
            { id: "note", label: "common.note", wrap: true, value: (row) => row.note },
            { id: "status", label: "common.status", listColumn: "status", groupable: true, value: (row, t) => statusLabel(row.status, t) },
            { id: "amount", label: "payment.amount.label", listColumn: "amount", money: true, value: (row) => row.amount },
        ],
    };
}
