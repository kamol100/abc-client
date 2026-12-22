"use client";

import { FC, useRef } from "react";
import { Printer } from "lucide-react";
import { useTranslation } from "react-i18next";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { formatMoney } from "@/lib/helper/helper";
import { printElement } from "@/lib/print-element";
import { MyButton } from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { HotspotCardPackage, HotspotVoucherBatchRow } from "@/components/hotspot-vouchers/hotspot-voucher-type";

type Props = {
    /** The batch's uuid. */
    batchId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

/** "1 day, 5 Mbps, 1 device" (and the data limit when the package has one). */
export function usePackageLine(): (pack: Pick<HotspotCardPackage, "validity_unit" | "validity_value" | "download_mbps" | "data_limit_gb" | "devices">) => string {
    const { t } = useTranslation();

    return (pack) =>
        [
            t(`hotspot.package.validity.${pack.validity_unit}`, { count: pack.validity_value }),
            t("hotspot.package.speed.mbps", { speed: pack.download_mbps }),
            pack.data_limit_gb == null ? null : t("hotspot.package.data_limit.gb", { amount: pack.data_limit_gb }),
            t("hotspot.voucher.card.devices", { count: pack.devices }),
        ].filter(Boolean).join(", ");
}

/**
 * The cards of one batch, ready to print: only the vouchers nobody has used, because a used
 * or cancelled code must not be sold.
 */
const HotspotVoucherPrintDialog: FC<Props> = ({ batchId, open, onOpenChange }) => {
    const { t } = useTranslation();
    const packageLine = usePackageLine();
    const sheetRef = useRef<HTMLDivElement | null>(null);

    const { data, isLoading, isError } = useApiQuery<ApiResponse<HotspotVoucherBatchRow>>({
        queryKey: ["hotspot-vouchers", "batch", batchId],
        url: `hotspot-voucher-batches/${batchId}`,
        pagination: false,
        enabled: open,
    });

    const batch = data?.data;
    const cards = (batch?.vouchers ?? []).filter((voucher) => voucher.status === "unused");
    const wifiName = batch?.zone?.wifi_name || batch?.zone?.name || "";
    const heading = batch
        ? t("hotspot.voucher.card.heading", { zone: batch.zone?.name ?? "", number: batch.number })
        : "";

    const print = () => {
        if (sheetRef.current) printElement(sheetRef.current, heading);
    };

    return (
        <MyDialog
            size="4xl"
            title="hotspot.voucher.card.title"
            open={open}
            onOpenChange={onOpenChange}
            headerAction={
                <MyButton variant="default" size="default" onClick={print} disabled={cards.length === 0}>
                    <Printer className="h-4 w-4" />
                    <span>{t("hotspot.voucher.card.print")}</span>
                </MyButton>
            }
        >
            {isLoading ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {Array.from({ length: 6 }, (_, index) => (
                        <Skeleton key={index} className="h-40 w-full" />
                    ))}
                </div>
            ) : isError || !batch ? (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                    {t("hotspot.voucher.card.failed")}
                </div>
            ) : (
                <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                        {t("hotspot.voucher.card.summary", { heading, count: cards.length })}
                        {cards.length < batch.quantity && ` ${t("hotspot.voucher.card.used_left_out", { count: batch.quantity - cards.length })}`}
                    </p>
                    <div ref={sheetRef} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {cards.map((voucher) => (
                            <div
                                key={voucher.id}
                                className="flex break-inside-avoid flex-col gap-2 rounded-md border border-dashed border-border bg-card p-3 text-card-foreground"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <span className="text-sm font-semibold leading-tight">{wifiName}</span>
                                    {batch.package && (
                                        <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
                                            {t("hotspot.voucher.card.price", { price: formatMoney(batch.package.price) })}
                                        </span>
                                    )}
                                </div>
                                {batch.package && <span className="text-xs text-muted-foreground">{packageLine(batch.package)}</span>}
                                <span className="rounded bg-muted px-2 py-1.5 text-center font-mono text-lg font-semibold tracking-wider">
                                    {voucher.code}
                                </span>
                                <span className="text-[11px] leading-snug text-muted-foreground">{t("hotspot.voucher.card.how_to")}</span>
                                {batch.zone?.help_phone && (
                                    <span className="text-[11px] text-muted-foreground">
                                        {t("hotspot.voucher.card.help", { phone: batch.zone.help_phone })}
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </MyDialog>
    );
};

export default HotspotVoucherPrintDialog;
