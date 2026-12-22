import HotspotVoucherBatchTable from "@/components/hotspot-vouchers/hotspot-voucher-batch-table";
import { t } from "@/lib/i18n/server";
import { Metadata } from "next";

export default async function HotspotVoucherBatches() {
    return <HotspotVoucherBatchTable />;
}

export const metadata: Metadata = {
    title: t("hotspot.voucher.batch.title"),
    description: t("hotspot.voucher.batch.title"),
};
