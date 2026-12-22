"use client";

import { FC } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { formatMoney } from "@/lib/helper/helper";
import type { HotspotCardPackage, HotspotSellableZone } from "@/components/hotspot-vouchers/hotspot-voucher-type";

/**
 * Under the "Make vouchers" fields: how many vouchers at what price, what there is to collect,
 * and what the batch costs the reseller's wallet. It reads the same two lists as the dropdowns.
 */
const HotspotVoucherBatchSummary: FC = () => {
    const { t } = useTranslation();
    const [zoneId, packageId, quantity] = useWatch({ name: ["zone_id", "package_id", "quantity"] });

    const { data: zones } = useApiQuery<ApiResponse<HotspotSellableZone[]>>({
        queryKey: ["hotspot-vouchers", "form-zones"],
        url: "hotspot-vouchers/zones",
        pagination: false,
    });
    const { data: packages } = useApiQuery<ApiResponse<HotspotCardPackage[]>>({
        queryKey: ["hotspot-vouchers", "form-packages", zoneId],
        url: `hotspot-vouchers/zones/${zoneId}/packages`,
        pagination: false,
        enabled: Boolean(zoneId),
    });

    const zone = zones?.data?.find((item) => item.id === zoneId);
    const chosen = zoneId ? packages?.data?.find((item) => item.id === packageId) : undefined;
    const count = Number(quantity);
    const ready = Boolean(zone && chosen && Number.isInteger(count) && count > 0);

    return (
        // A fixed height for its two lines, so the dialog does not grow when they appear.
        <div className="flex min-h-[4.5rem] flex-col justify-center gap-1 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
            {ready && chosen && zone ? (
                <>
                    <p className="font-medium tabular-nums">
                        {t("hotspot.voucher.batch.summary.total", {
                            count,
                            price: formatMoney(chosen.price),
                            total: formatMoney(count * chosen.price),
                        })}
                    </p>
                    <p className="text-muted-foreground tabular-nums">
                        {zone.charges_wallet
                            ? t("hotspot.voucher.batch.summary.wallet", { amount: formatMoney(count * chosen.reseller_price) })
                            : t("hotspot.voucher.batch.summary.company")}
                    </p>
                </>
            ) : (
                <p className="text-muted-foreground">{t("hotspot.voucher.batch.summary.empty")}</p>
            )}
        </div>
    );
};

export default HotspotVoucherBatchSummary;
