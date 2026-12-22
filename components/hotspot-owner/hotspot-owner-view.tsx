"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, Ticket, TrendingUp, Wallet, Wifi } from "lucide-react";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";
import { formatMoney } from "@/lib/helper/helper";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import MyTooltip from "@/components/my-tooltip";
import StatChips, { type StatChip } from "@/components/stat-chips";
import HotspotVoucherSellForm from "@/components/hotspot-sales/hotspot-voucher-sell-form";
import HotspotVoucherBatchTable from "@/components/hotspot-vouchers/hotspot-voucher-batch-table";
import { usePackageLine } from "@/components/hotspot-vouchers/hotspot-voucher-print-dialog";
import type { HotspotOwnerOverview, HotspotOwnerZone } from "@/components/hotspot-owner/hotspot-owner-type";
import type { HotspotZoneState } from "@/components/hotspot-zones/hotspot-zone-type";

const STATE_BADGE: Record<HotspotZoneState, MyBadgeType> = {
    running: "success",
    off: "closed",
    not_set_up: "warning",
};

/** One zone: how it stands now, and what each package sells for and leaves its seller. */
const ZoneCard: FC<{ zone: HotspotOwnerZone; showCost: boolean }> = ({ zone, showCost }) => {
    const { t } = useTranslation();
    const packageLine = usePackageLine();
    const taka = (amount: number) => t("hotspot.voucher.card.price", { price: formatMoney(amount) });

    return (
        <Card className="rounded-xl" data-testid="owner-zone">
            <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">{zone.name}</span>
                        {zone.wifi_name && <span className="truncate text-xs text-muted-foreground">{zone.wifi_name}</span>}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                        <MyBadge type={STATE_BADGE[zone.state]} variant="soft" size="sm">
                            {t(`hotspot.zone.state.${zone.state}`)}
                        </MyBadge>
                        {zone.router_error && (
                            <MyTooltip content={<span>{zone.router_error}</span>}>
                                <span className="theme-tone-warning whitespace-nowrap text-xs">{t("hotspot.zone.router_no_answer")}</span>
                            </MyTooltip>
                        )}
                    </div>
                </div>

                <dl className="grid grid-cols-3 gap-2 text-sm">
                    {(
                        [
                            ["unused", zone.unused],
                            ["online", zone.online],
                            ["sold_today", zone.sold_today],
                        ] as const
                    ).map(([key, value]) => (
                        <div key={key} className="rounded-md border bg-muted/40 px-2 py-1.5">
                            <dt className="text-xs text-muted-foreground">{t(`hotspot.owner.totals.${key}`)}</dt>
                            <dd className="font-semibold tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>

                {zone.packages.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("hotspot.owner.no_packages")}</p>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-muted-foreground">
                                <th className="py-1 font-medium">{t("hotspot.owner.package.name")}</th>
                                <th className="py-1 text-right font-medium">{t("hotspot.owner.package.price")}</th>
                                {showCost && <th className="py-1 text-right font-medium">{t("hotspot.owner.package.cost")}</th>}
                                {showCost && <th className="py-1 text-right font-medium">{t("hotspot.owner.package.profit")}</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {zone.packages.map((item) => (
                                <tr key={item.id} className="border-t">
                                    <td className="py-1.5">
                                        <span className="flex flex-col">
                                            <span className="font-medium">{item.name}</span>
                                            <span className="text-xs text-muted-foreground">{packageLine(item)}</span>
                                        </span>
                                    </td>
                                    <td className="whitespace-nowrap py-1.5 text-right tabular-nums">{taka(item.price)}</td>
                                    {showCost && <td className="whitespace-nowrap py-1.5 text-right tabular-nums">{taka(item.cost)}</td>}
                                    {showCost && <td className="theme-tone-success whitespace-nowrap py-1.5 text-right tabular-nums">{taka(item.profit)}</td>}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </CardContent>
        </Card>
    );
};

/**
 * "My hotspot": for the side that sells in a zone. The wallet and today's figures, each zone with
 * its packages, and under them the batches of cards, with "Make vouchers" on that list.
 */
const HotspotOwnerView: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { data, isLoading } = useApiQuery<ApiResponse<HotspotOwnerOverview>>({
        // Under the vouchers' key: a new batch or a sale refreshes these figures.
        queryKey: ["hotspot-vouchers", "owner"],
        url: "hotspot-vouchers/owner",
        pagination: false,
    });
    const overview = data?.data;
    const wallet = overview?.wallet ?? null;
    // A reseller's staff have a wallet and a cost; the company's own zones have neither.
    const isOwner = wallet !== null;
    const totals = overview?.totals;

    // Always rendered, so nothing moves when the figures arrive.
    const chips: StatChip[] = [
        { key: "wallet", label: "hotspot.owner.totals.wallet", icon: Wallet, amount: wallet?.balance ?? 0 },
        { key: "unused", label: "hotspot.owner.totals.unused", icon: Ticket, format: "count", amount: totals?.unused ?? 0 },
        { key: "online", label: "hotspot.owner.totals.online", icon: Wifi, format: "count", tone: "theme-tone-success", amount: totals?.online ?? 0 },
        { key: "amount", label: "hotspot.owner.totals.amount_today", icon: Banknote, amount: totals?.amount_today ?? 0 },
        { key: "profit", label: "hotspot.owner.totals.profit_today", icon: TrendingUp, tone: "theme-tone-success", amount: totals?.profit_today ?? 0 },
    ];

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            <div className="flex flex-none flex-wrap items-center justify-between gap-3">
                <StatChips items={chips} isLoading={isLoading} />
                {hasPermission("hotspot-vouchers.create") && <HotspotVoucherSellForm />}
            </div>

            {/* The zones keep the height of a card with a few packages while they load, so the list under them stays put. */}
            <div className="grid min-h-80 flex-none content-start gap-3 md:grid-cols-2 xl:grid-cols-3">
                {isLoading ? (
                    <Skeleton className="h-80 rounded-xl" />
                ) : overview && overview.zones.length > 0 ? (
                    overview.zones.map((zone) => <ZoneCard key={zone.id} zone={zone} showCost={isOwner} />)
                ) : (
                    <p className="col-span-full self-center text-sm text-muted-foreground" data-testid="owner-empty">
                        {t("hotspot.owner.no_zones")}
                    </p>
                )}
            </div>

            <p className="flex-none text-xs text-muted-foreground">{t(isOwner ? "hotspot.owner.note_owner" : "hotspot.owner.note_company")}</p>

            <div className="flex min-h-[420px] flex-1 flex-col">
                <HotspotVoucherBatchTable />
            </div>
        </div>
    );
};

export default HotspotOwnerView;
