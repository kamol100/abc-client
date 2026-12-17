import PricingRowsEditor from "@/components/subscription/pricing-page/pricing-rows-editor";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: t("pricing_rows.title"),
};

export default function SubscriptionPricingPage() {
  return <PricingRowsEditor />;
}
