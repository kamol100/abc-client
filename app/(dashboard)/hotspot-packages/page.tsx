import HotspotPackageTable from "@/components/hotspot-packages/hotspot-package-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default async function HotspotPackages() {
    return <HotspotPackageTable />;
}

export const metadata: Metadata = {
    title: t("hotspot.package.title"),
    description: t("hotspot.package.title"),
};
