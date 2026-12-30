import LegalPage from "@/components/marketing/legal/legal-page";
import { t } from "@/lib/i18n/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: t("legal.terms.meta.title"),
  description: t("legal.terms.meta.description"),
};

export default function TermsRoute() {
  return <LegalPage page="terms" />;
}
