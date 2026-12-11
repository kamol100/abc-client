import ResellerSubscriptionTable from "@/components/subscription/reseller-subscription-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: t("subscription.reseller.title"),
};

export default function ResellerSubscriptionsPage() {
  return <ResellerSubscriptionTable />;
}
