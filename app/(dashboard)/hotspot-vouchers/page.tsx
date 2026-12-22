import HotspotVoucherTable from "@/components/hotspot-vouchers/hotspot-voucher-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default async function HotspotVouchers() {
    return <HotspotVoucherTable />;
}

export const metadata: Metadata = {
    title: t("hotspot.voucher.title"),
    description: t("hotspot.voucher.title"),
};
