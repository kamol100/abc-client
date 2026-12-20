import { Metadata } from "next";
import InvoiceDueZoneReport from "@/components/reports/invoice-due-zone/invoice-due-zone-report";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
    title: t("menu.reports.invoice_due_zone.title"),
};

export default function InvoiceDueZoneReportPage() {
    return <InvoiceDueZoneReport />;
}
