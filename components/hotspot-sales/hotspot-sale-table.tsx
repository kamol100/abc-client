"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, Building2, Store, Ticket } from "lucide-react";
import useApiQuery, { type ApiResponse, type PaginatedData } from "@/hooks/use-api-query";
import { usePermissions, useProfile } from "@/context/app-provider";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import { HotspotSaleColumns, hotspotSaleSummaryColumns, type HotspotSaleRow } from "@/components/hotspot-sales/hotspot-sale-column";
import HotspotSaleFilterSchema from "@/components/hotspot-sales/hotspot-sale-filter-schema";
import HotspotSaleInHandStrip from "@/components/hotspot-sales/hotspot-sale-in-hand";
import HotspotVoucherSellForm from "@/components/hotspot-sales/hotspot-voucher-sell-form";
import {
    HOTSPOT_SALE_VIEWS,
    type HotspotSaleSummary,
    type HotspotSaleTotals,
    type HotspotSaleView,
} from "@/components/hotspot-sales/hotspot-sale-type";

type SaleList = ApiResponse<PaginatedData<HotspotSaleRow> & { totals?: HotspotSaleTotals }>;

/** Chooses how the sales are shown: always the same four buttons. */
const ViewSwitch: FC<{ view: HotspotSaleView; onChange: (view: HotspotSaleView) => void }> = ({ view, onChange }) => {
    const { t } = useTranslation();

    return (
        <ToggleGroup
            type="single"
            value={view}
            onValueChange={(next) => next && onChange(next as HotspotSaleView)}
            aria-label={t("hotspot.sale.view.label")}
            className="gap-0 rounded-[var(--radius)] border border-input bg-transparent p-0.5"
        >
            {HOTSPOT_SALE_VIEWS.map((item) => (
                <ToggleGroupItem
                    key={item}
                    value={item}
                    variant="outline"
                    className={cn(
                        "whitespace-nowrap rounded-[var(--radius)] px-2.5 text-xs font-medium transition-colors",
                        view === item && "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                    )}
                >
                    {t(`hotspot.sale.view.${item}`)}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
};

const HotspotSaleTable: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const isReseller = Boolean(profile?.reseller);
    const { isMobile } = useSidebar();
    const [view, setView] = useState<HotspotSaleView>("zone");
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue]
    );
    const summarised = view !== "sales";

    const list = useApiQuery<SaleList>({
        queryKey: ["hotspot-sales", "list"],
        url: "hotspot-sales",
        params,
        enabled: !summarised,
    });
    const summary = useApiQuery<ApiResponse<HotspotSaleSummary>>({
        queryKey: ["hotspot-sales", "summary", view],
        url: "hotspot-sales/summary",
        params: { ...params, by: summarised ? view : "zone" },
        pagination: false,
        enabled: summarised,
    });

    const isLoading = summarised ? summary.isLoading : list.isLoading;
    const totals = summarised ? summary.data?.data?.totals : list.data?.data?.totals;
    const pagination = list.data?.data?.pagination;
    const summaryColumns = useMemo(() => hotspotSaleSummaryColumns(summarised ? view : "zone"), [summarised, view]);

    // Always rendered, so the toolbar does not move when the sums arrive. A reseller's staff see
    // what they pay the company as their cost, and the rest as their profit.
    const chips: StatChip[] = [
        { key: "count", label: "hotspot.sale.totals.count", icon: Ticket, format: "count", amount: totals?.count ?? 0 },
        { key: "amount", label: "hotspot.sale.totals.amount", icon: Banknote, amount: totals?.amount ?? 0 },
        { key: "income", label: isReseller ? "hotspot.sale.totals.cost" : "hotspot.sale.totals.company_income", icon: Building2, amount: totals?.company_income ?? 0 },
        { key: "profit", label: isReseller ? "hotspot.sale.totals.profit" : "hotspot.sale.totals.owner_profit", icon: Store, tone: "theme-tone-success", amount: totals?.owner_profit ?? 0 },
    ];

    const { title: toolbarTitle, density } = useStatChipsToolbar({
        title: t("hotspot.sale.title"),
        total: summarised ? undefined : pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${totals?.count}|${totals?.amount}|${totals?.company_income}|${totals?.owner_profit}`,
    });

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        center: [
            { key: "totals", node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} /> },
        ],
        page: "hotspot_sales",
        features: {
            columns: true,
            filter: { filter: HotspotSaleFilterSchema() },
            add: hasPermission("hotspot-vouchers.create") ? <HotspotVoucherSellForm /> : undefined,
        },
    };

    return (
        // The page gives its one child the full height: the line keeps its own, the list takes the rest.
        <div className="flex min-h-0 flex-1 flex-col">
            {/* One line of one height on a wide screen: the view switch, then the money still in hand. */}
            <div className="mb-3 flex min-h-10 flex-none flex-wrap items-center gap-3 lg:h-10 lg:flex-nowrap">
                <ViewSwitch view={view} onChange={setView} />
                {!isReseller && <HotspotSaleInHandStrip />}
            </div>
            {summarised ? (
                <DataTable
                    key="summary"
                    error={summary.error}
                    data={summary.data?.data?.rows ?? []}
                    setFilter={setFilter}
                    columns={summaryColumns}
                    toolbar={toolbar}
                    isLoading={summary.isLoading}
                    isFetching={summary.isFetching}
                    queryKey="hotspot-sales"
                />
            ) : (
                <DataTable
                    key="sales"
                    error={list.error}
                    data={list.data?.data?.data ?? []}
                    setFilter={setFilter}
                    columns={HotspotSaleColumns}
                    toolbar={toolbar}
                    pagination={pagination}
                    setCurrentPage={list.setCurrentPage}
                    isLoading={list.isLoading}
                    isFetching={list.isFetching}
                    queryKey="hotspot-sales"
                />
            )}
        </div>
    );
};

export default HotspotSaleTable;
