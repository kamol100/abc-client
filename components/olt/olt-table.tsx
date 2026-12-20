"use client";

import { FC, useMemo, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import MyButton from "@/components/my-button";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import OltCard, { OltCardSkeleton } from "@/components/olt/olt-card";
import { useOltColumns } from "@/components/olt/olt-column";
import { OltRow } from "@/components/olt/olt-type";
import { useOltListView } from "@/components/olt/use-olt-list-view";

const OLT_FILTER: FieldConfig[] = [
    { type: "text", name: "search", placeholder: "olt.filters.search", permission: true, watchForFilter: true },
];

const GRID_CLASS = "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
/** Placeholder cards while a page loads: enough to fill the first rows at every width. */
const SKELETON_CARDS = 8;

const OltTable: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const canShow = hasPermission("olts.show");
    const canPing = hasPermission("devices.ping");
    const columns = useOltColumns();
    const [view, setView] = useOltListView();
    const isGrid = view === "grid";
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<PaginatedApiResponse<OltRow>>({
        queryKey: ["olts"],
        url: "olts",
        params,
    });

    const olts = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const toolbarTitle = pagination?.total
        ? `${t("olt.title_plural")} (${pagination.total})`
        : t("olt.title_plural");

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "olts",
        // One button in one place: it shows the other view's icon.
        beforeFilter: [
            {
                key: "view",
                node: (
                    <MyButton
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={t(isGrid ? "olt.grid.to_list" : "olt.grid.to_grid")}
                        tooltip={isGrid ? "olt.grid.to_list" : "olt.grid.to_grid"}
                        onClick={() => setView(isGrid ? "list" : "grid")}
                    >
                        {isGrid ? <List /> : <LayoutGrid />}
                    </MyButton>
                ),
            },
        ],
        features: {
            // Columns and table width mean nothing for cards.
            columns: !isGrid,
            layoutToggle: !isGrid,
            filter: { filter: OLT_FILTER },
        },
    };

    return (
        <DataTable
            error={listError}
            data={olts}
            setFilter={setFilter}
            columns={columns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="olts"
            cards={
                isGrid
                    ? {
                          render: (rows) => (
                              <div className={GRID_CLASS}>
                                  {rows.map((olt) => (
                                      <OltCard key={olt.id} olt={olt} canShow={canShow} canPing={canPing} />
                                  ))}
                              </div>
                          ),
                          skeleton: (
                              <div className={GRID_CLASS}>
                                  {Array.from({ length: SKELETON_CARDS }, (_, index) => (
                                      <OltCardSkeleton key={index} />
                                  ))}
                              </div>
                          ),
                      }
                    : undefined
            }
        />
    );
};

export default OltTable;
