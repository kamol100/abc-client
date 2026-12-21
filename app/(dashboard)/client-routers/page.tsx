import { Metadata } from "next";
import RouterSetup from "@/components/client-routers/router-setup";
import { t } from "@/lib/i18n/server";

export const metadata: Metadata = {
    title: t("client_routers.setup.title"),
};

export default function ClientRoutersPage() {
    return <RouterSetup />;
}
