"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleOff, Tag } from "lucide-react";
import useApiQuery, { type ApiResponse, type PaginatedData } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";
import { useSidebar } from "@/components/ui/sidebar";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import { HotspotPackageColumns } from "@/components/hotspot-packages/hotspot-package-column";
import HotspotPackageFilterSchema from "@/components/hotspot-packages/hotspot-package-filter-schema";
import HotspotPackageForm from "@/components/hotspot-packages/hotspot-package-form";
import type { HotspotPackageRow, HotspotPackageTotals } from "@/components/hotspot-packages/hotspot-package-type";

type PackageList = ApiResponse<PaginatedData<HotspotPackageRow> & { totals?: HotspotPackageTotals }>;

const HotspotPackageTable: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { isMobile } = useSidebar();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<PackageList>({
        queryKey: ["hotspot-packages"],
        url: "hotspot-packages",
        params,
    });

    const packages = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const totals = data?.data?.totals;

    // Always rendered, so the toolbar does not move when the counts arrive.
    const chips: StatChip[] = [
        { key: "on-sale", label: "hotspot.package.totals.on_sale", icon: Tag, tone: "theme-tone-success", format: "count", amount: totals?.on_sale ?? 0 },
        { key: "off", label: "hotspot.package.totals.off", icon: CircleOff, format: "count", amount: totals?.off ?? 0 },
    ];

    const { title: toolbarTitle, density } = useStatChipsToolbar({
        title: t("hotspot.package.title"),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${totals?.on_sale}|${totals?.off}`,
    });

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        center: [
            { key: "totals", node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} /> },
        ],
        page: "hotspot_packages",
        features: {
            columns: true,
            filter: { filter: HotspotPackageFilterSchema() },
            add: hasPermission("hotspot-packages.create") ? HotspotPackageForm : undefined,
        },
    };

    return (
        <DataTable
            error={listError}
            data={packages}
            setFilter={setFilter}
            columns={HotspotPackageColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="hotspot-packages"
        />
    );
};

export default HotspotPackageTable;
