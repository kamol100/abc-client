"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Ban, CircleCheck, Ticket, Wifi } from "lucide-react";
import useApiQuery, { type ApiResponse, type PaginatedData } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";
import { useSidebar } from "@/components/ui/sidebar";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import HotspotVoucherSellForm from "@/components/hotspot-sales/hotspot-voucher-sell-form";
import HotspotVoucherBatchForm from "@/components/hotspot-vouchers/hotspot-voucher-batch-form";
import { HotspotVoucherColumns } from "@/components/hotspot-vouchers/hotspot-voucher-column";
import HotspotVoucherFilterSchema from "@/components/hotspot-vouchers/hotspot-voucher-filter-schema";
import type { HotspotVoucherRow, HotspotVoucherTotals } from "@/components/hotspot-vouchers/hotspot-voucher-type";

type VoucherList = ApiResponse<PaginatedData<HotspotVoucherRow> & { totals?: HotspotVoucherTotals }>;

const HotspotVoucherTable: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { isMobile } = useSidebar();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<VoucherList>({
        queryKey: ["hotspot-vouchers"],
        url: "hotspot-vouchers",
        params,
    });

    const vouchers = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const totals = data?.data?.totals;

    // Always rendered, so the toolbar does not move when the counts arrive.
    const chips: StatChip[] = [
        { key: "unused", label: "hotspot.voucher.status.unused", icon: Ticket, format: "count", amount: totals?.unused ?? 0 },
        { key: "in-use", label: "hotspot.voucher.status.in_use", icon: Wifi, tone: "theme-tone-success", format: "count", amount: totals?.in_use ?? 0 },
        { key: "finished", label: "hotspot.voucher.status.finished", icon: CircleCheck, format: "count", amount: totals?.finished ?? 0 },
        { key: "cancelled", label: "hotspot.voucher.status.cancelled", icon: Ban, tone: "theme-tone-danger", format: "count", amount: totals?.cancelled ?? 0 },
    ];

    const { title: toolbarTitle, density } = useStatChipsToolbar({
        title: t("hotspot.voucher.title"),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${totals?.unused}|${totals?.in_use}|${totals?.finished}|${totals?.cancelled}`,
    });

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        center: [
            { key: "totals", node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} /> },
        ],
        // One voucher for a customer who is standing there; "add" makes a whole batch of cards.
        end: [{ key: "sell", node: <HotspotVoucherSellForm />, show: hasPermission("hotspot-vouchers.create"), inFilterRow: false }],
        page: "hotspot_vouchers",
        features: {
            columns: true,
            filter: { filter: HotspotVoucherFilterSchema() },
            add: hasPermission("hotspot-vouchers.create") ? HotspotVoucherBatchForm : undefined,
        },
    };

    return (
        <DataTable
            error={listError}
            data={vouchers}
            setFilter={setFilter}
            columns={HotspotVoucherColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="hotspot-vouchers"
        />
    );
};

export default HotspotVoucherTable;
