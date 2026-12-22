import HotspotZoneTable from "@/components/hotspot-zones/hotspot-zone-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default async function HotspotZones() {
    return <HotspotZoneTable />;
}

export const metadata: Metadata = {
    title: t("hotspot.zone.title"),
    description: t("hotspot.zone.title"),
};
