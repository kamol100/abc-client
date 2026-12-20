"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { SubZoneRow } from "@/components/sub-zones/sub-zone-type";
import { SubZonesColumns } from "@/components/sub-zones/sub-zones-column";
import SubZoneForm from "@/components/sub-zones/sub-zone-form";

const SubZoneTable: FC = () => {
    const { t } = useTranslation();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () =>
            filterValue
                ? Object.fromEntries(new URLSearchParams(filterValue))
                : undefined,
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<SubZoneRow>>({
            queryKey: ["sub-zones"],
            url: "sub-zones",
            params,
        });

    const subZones = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? `${t("sub_zone.title")} (${pagination.total})`
        : t("sub_zone.title");

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "sub_zones",
        features: {
            columns: true,
            add: SubZoneForm,
        },
    };

    return (
        <DataTable
            error={listError}
            data={subZones}
            setFilter={setFilter}
            columns={SubZonesColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
        />
    );
};

export default SubZoneTable;
