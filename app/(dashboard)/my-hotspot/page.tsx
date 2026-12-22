import HotspotOwnerView from "@/components/hotspot-owner/hotspot-owner-view";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default async function MyHotspot() {
    return <HotspotOwnerView />;
}

export const metadata: Metadata = {
    title: t("hotspot.owner.title"),
    description: t("hotspot.owner.title"),
};
