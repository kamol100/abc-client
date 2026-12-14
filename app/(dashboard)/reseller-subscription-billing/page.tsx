import { Metadata } from "next";
import ResellerSubscriptionBillingTable from "@/components/resellers/reseller-subscription-billing-table";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
    title: t("reseller_billing.title"),
};

export default function ResellerSubscriptionBillingPage() {
    return <ResellerSubscriptionBillingTable />;
}
