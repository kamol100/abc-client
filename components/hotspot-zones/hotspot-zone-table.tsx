"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { TriangleAlert, Wifi, WifiOff } from "lucide-react";
import useApiQuery, { type ApiResponse, type PaginatedData } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";
import { useSidebar } from "@/components/ui/sidebar";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import { HotspotZoneColumns } from "@/components/hotspot-zones/hotspot-zone-column";
import HotspotZoneFilterSchema from "@/components/hotspot-zones/hotspot-zone-filter-schema";
import HotspotZoneForm from "@/components/hotspot-zones/hotspot-zone-form";
import type { HotspotZoneRow, HotspotZoneTotals } from "@/components/hotspot-zones/hotspot-zone-type";

type ZoneList = ApiResponse<PaginatedData<HotspotZoneRow> & { totals?: HotspotZoneTotals }>;

const HotspotZoneTable: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { isMobile } = useSidebar();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<ZoneList>({
        queryKey: ["hotspot-zones"],
        url: "hotspot-zones",
        params,
    });

    const zones = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const totals = data?.data?.totals;

    // Always rendered, so the toolbar does not move when the counts arrive.
    const chips: StatChip[] = [
        { key: "running", label: "hotspot.zone.totals.running", icon: Wifi, tone: "theme-tone-success", format: "count", amount: totals?.running ?? 0 },
        { key: "off", label: "hotspot.zone.totals.off", icon: WifiOff, format: "count", amount: totals?.off ?? 0 },
        { key: "not-set-up", label: "hotspot.zone.totals.not_set_up", icon: TriangleAlert, tone: "theme-tone-warning", format: "count", amount: totals?.not_set_up ?? 0 },
    ];

    const { title: toolbarTitle, density } = useStatChipsToolbar({
        title: t("hotspot.zone.title"),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${totals?.running}|${totals?.off}|${totals?.not_set_up}`,
    });

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        center: [
            { key: "totals", node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} /> },
        ],
        page: "hotspot_zones",
        features: {
            columns: true,
            filter: { filter: HotspotZoneFilterSchema() },
            add: hasPermission("hotspot-zones.create") ? HotspotZoneForm : undefined,
        },
    };

    return (
        <DataTable
            error={listError}
            data={zones}
            setFilter={setFilter}
            columns={HotspotZoneColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="hotspot-zones"
        />
    );
};

export default HotspotZoneTable;
