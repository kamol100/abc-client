import HotspotSessionTable from "@/components/hotspot-sessions/hotspot-session-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default async function HotspotSessions() {
    return <HotspotSessionTable />;
}

export const metadata: Metadata = {
    title: t("hotspot.session.title"),
    description: t("hotspot.session.title"),
};
