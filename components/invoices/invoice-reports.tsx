"use client";

import { FC } from "react";
import { BadgePercent, CircleAlert, CircleCheck, Receipt, Sigma, Wallet } from "lucide-react";
import { toNumber } from "@/lib/helper/helper";
import StatChips, { type StatChip, type StatChipsDensity } from "@/components/stat-chips";
import type { InvoiceReports as InvoiceReportsType } from "@/components/invoices/invoice-type";

type Props = {
    reports?: InvoiceReportsType | null;
    isLoading?: boolean;
    /**
     * "block" (default): its own row above a table, chips in one wrapping row.
     * "toolbar": in the table toolbar's center, sized by `density`.
     */
    layout?: "block" | "toolbar";
    /** Toolbar layout only. See `StatChipsDensity`. */
    density?: InvoiceReportsDensity;
    /**
     * The client's wallet balance, shown as a last "Advance Payment" chip. Only the
     * client view passes it; without it the chip is not there.
     */
    advancePayment?: number | string | null;
};

export type InvoiceReportsDensity = StatChipsDensity;

/** What is still to be collected: the total after discount minus what was paid. */
export const invoiceReportsDue = (reports: InvoiceReportsType | null | undefined): number =>
    Math.max(0, toNumber(reports?.after_discount_amount) - toNumber(reports?.amount_paid));

const invoiceChips = (reports: InvoiceReportsType | null | undefined): StatChip[] => [
    { key: "total_amount", label: "invoice.reports.sub_total", icon: Receipt, amount: toNumber(reports?.total_amount) },
    { key: "discount", label: "invoice.reports.discount", icon: BadgePercent, amount: toNumber(reports?.discount) },
    { key: "after_discount_amount", label: "invoice.reports.total", icon: Sigma, amount: toNumber(reports?.after_discount_amount) },
    { key: "amount_paid", label: "invoice.reports.paid", icon: CircleCheck, tone: "text-success", amount: toNumber(reports?.amount_paid) },
    { key: "due", label: "invoice.reports.due", icon: CircleAlert, tone: "text-destructive", amount: invoiceReportsDue(reports) },
];

/** Invoice totals as chips (see `StatChips`). */
const InvoiceReports: FC<Props> = ({ reports, isLoading = false, layout = "block", density = "grid", advancePayment }) => {
    const items = invoiceChips(reports);
    if (advancePayment !== undefined) {
        items.push({
            key: "advance_payment",
            label: "invoice.reports.advance_payment",
            icon: Wallet,
            tone: "text-primary",
            amount: toNumber(advancePayment),
        });
    }

    return <StatChips items={items} isLoading={isLoading} layout={layout} density={density} />;
};

export default InvoiceReports;
