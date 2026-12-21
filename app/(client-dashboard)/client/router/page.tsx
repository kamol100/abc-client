import { Metadata } from "next";
import { t } from "@/lib/i18n/server";
import ClientMyRouter from "@/components/client-area/router/client-my-router";

export const metadata: Metadata = {
  title: t("client_router.title"),
};

export default function ClientRouterPage() {
  return <ClientMyRouter />;
}
