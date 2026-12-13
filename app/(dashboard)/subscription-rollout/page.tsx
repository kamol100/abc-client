import SubscriptionRolloutTable from "@/components/subscription/subscription-rollout-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: t("subscription.rollout.title"),
};

export default function SubscriptionRolloutPage() {
  return <SubscriptionRolloutTable />;
}
