"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { History, Wifi } from "lucide-react";
import useApiQuery, { type ApiResponse, type PaginatedData } from "@/hooks/use-api-query";
import { useSidebar } from "@/components/ui/sidebar";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import { HotspotSessionColumns } from "@/components/hotspot-sessions/hotspot-session-column";
import HotspotSessionFilterSchema from "@/components/hotspot-sessions/hotspot-session-filter-schema";
import { HotspotSessionReadingText, HotspotSessionRefresh } from "@/components/hotspot-sessions/hotspot-session-reading";
import type { HotspotSessionRow, HotspotSessionTotals, HotspotSessionZone } from "@/components/hotspot-sessions/hotspot-session-type";

type SessionList = ApiResponse<PaginatedData<HotspotSessionRow> & { totals?: HotspotSessionTotals }>;

/** The routers are read every minute; the list follows without a reload. */
const REFRESH_MS = 60_000;

const HotspotSessionTable: FC = () => {
    const { t } = useTranslation();
    const { isMobile } = useSidebar();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<SessionList>({
        queryKey: ["hotspot-sessions"],
        url: "hotspot-sessions",
        params,
        refetchInterval: REFRESH_MS,
    });
    const { data: zoneData, isLoading: zonesLoading } = useApiQuery<ApiResponse<HotspotSessionZone[]>>({
        queryKey: ["hotspot-sessions", "zones"],
        url: "hotspot-sessions/zones",
        pagination: false,
        refetchInterval: REFRESH_MS,
    });

    const sessions = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const totals = data?.data?.totals;
    const zones = zoneData?.data ?? [];

    // Always rendered, so the toolbar does not move when the counts arrive.
    const chips: StatChip[] = [
        { key: "online", label: "hotspot.session.state.online", icon: Wifi, tone: "theme-tone-success", format: "count", amount: totals?.online ?? 0 },
        { key: "ended", label: "hotspot.session.state.ended", icon: History, format: "count", amount: totals?.ended ?? 0 },
    ];

    const { title: toolbarTitle, density } = useStatChipsToolbar({
        title: t("hotspot.session.title"),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${totals?.online}|${totals?.ended}`,
    });

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        center: [
            { key: "totals", node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} /> },
        ],
        end: [
            {
                key: "reading",
                node: <HotspotSessionReadingText zones={zones} isLoading={zonesLoading} />,
                mobile: "row",
                inFilterRow: false,
            },
            { key: "refresh", node: <HotspotSessionRefresh /> },
        ],
        page: "hotspot_sessions",
        features: {
            columns: true,
            filter: { filter: HotspotSessionFilterSchema() },
        },
    };

    return (
        <DataTable
            error={listError}
            data={sessions}
            setFilter={setFilter}
            columns={HotspotSessionColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="hotspot-sessions"
        />
    );
};

export default HotspotSessionTable;
