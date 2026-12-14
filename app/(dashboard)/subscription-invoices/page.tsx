import { Metadata } from "next";
import SubscriptionInvoiceTable from "@/components/subscription-invoices/subscription-invoice-table";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
    title: t("subscription_invoice.title"),
};

export default function SubscriptionInvoicesPage() {
    return <SubscriptionInvoiceTable />;
}
