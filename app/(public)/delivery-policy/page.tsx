import LegalPage from "@/components/marketing/legal/legal-page";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: t("legal.delivery.meta.title"),
  description: t("legal.delivery.meta.description"),
};

export default function DeliveryPolicyRoute() {
  return <LegalPage page="delivery" />;
}
