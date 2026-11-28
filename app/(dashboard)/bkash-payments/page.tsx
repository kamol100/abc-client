import { Metadata } from "next";
import BkashPaymentTable from "@/components/bkash-payments/bkash-payment-table";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: t("bkash_payment.title_plural"),
};

export default function BkashPaymentsPage() {
  return <BkashPaymentTable />;
}
