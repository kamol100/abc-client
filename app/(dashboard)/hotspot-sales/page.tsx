import HotspotSaleTable from "@/components/hotspot-sales/hotspot-sale-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default async function HotspotSales() {
    return <HotspotSaleTable />;
}

export const metadata: Metadata = {
    title: t("hotspot.sale.title"),
    description: t("hotspot.sale.title"),
};
