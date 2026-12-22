"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { HandCoins } from "lucide-react";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { formatMoney } from "@/lib/helper/helper";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import type { HotspotSaleInHand } from "@/components/hotspot-sales/hotspot-sale-type";

/**
 * The money of sold cards that is still with the staff who hold the cards, and the button with
 * which a holder records their own into their fund. One line of fixed height above the list,
 * shown or not as a whole once the answer is there: the list under it does not move twice.
 */
const HotspotSaleInHandStrip: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { data, isLoading } = useApiQuery<ApiResponse<HotspotSaleInHand[]>>({
        queryKey: ["hotspot-sales", "in-hand"],
        url: "hotspot-sales/in-hand",
        pagination: false,
    });
    const { mutateAsync: record } = useApiMutation({
        url: "/hotspot-sales/record",
        method: "POST",
        invalidateKeys: "hotspot-sales",
        successMessage: "hotspot.sale.in_hand.recorded",
    });

    const holders = data?.data ?? [];
    const mine = holders.find((holder) => holder.mine);
    const total = holders.reduce((sum, holder) => sum + holder.amount, 0);

    if (isLoading || holders.length === 0) {
        // The line's place is kept while the answer is on its way; with nothing in hand it is an empty line.
        return <div className="mb-3 min-h-12 flex-none" aria-hidden="true" />;
    }

    return (
        <div
            className="mb-3 flex min-h-12 flex-none flex-wrap items-center gap-x-4 gap-y-2 rounded-md border bg-muted/40 px-3 py-1.5 text-sm sm:h-12 sm:flex-nowrap"
            data-testid="in-hand-strip"
        >
            <span className="flex shrink-0 items-center gap-2 whitespace-nowrap font-medium">
                <HandCoins className="size-4" aria-hidden />
                {t("hotspot.sale.in_hand.title", { amount: formatMoney(total) })}
            </span>
            {/* One line from the small screen up: many holders are cut off, never wrapped, so the list under the line stays put. */}
            <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1 overflow-hidden text-muted-foreground sm:flex-nowrap">
                {holders.map((holder) => (
                    <span key={holder.holder?.id ?? "none"} className="whitespace-nowrap">
                        {t("hotspot.sale.in_hand.holder", {
                            name: holder.holder?.name || t("hotspot.sale.in_hand.nobody"),
                            amount: formatMoney(holder.amount),
                            count: holder.vouchers,
                        })}
                    </span>
                ))}
            </span>
            {mine && hasPermission("hotspot-sales.record") && (
                <MyDialog
                    size="sm"
                    title="hotspot.sale.in_hand.confirm_title"
                    titleValues={{ amount: formatMoney(mine.amount), count: mine.vouchers }}
                    description="hotspot.sale.in_hand.confirmation"
                    confirmText="hotspot.sale.in_hand.record"
                    trigger={
                        <MyButton action="save" icon={false} size="sm" variant="default">
                            {t("hotspot.sale.in_hand.record_mine", { amount: formatMoney(mine.amount) })}
                        </MyButton>
                    }
                    onConfirm={async () => {
                        await record(undefined);
                    }}
                />
            )}
        </div>
    );
};

export default HotspotSaleInHandStrip;
