import LegalPage from "@/components/marketing/legal/legal-page";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: t("legal.privacy.meta.title"),
  description: t("legal.privacy.meta.description"),
};

export default function PrivacyPolicyRoute() {
  return <LegalPage page="privacy" />;
}
