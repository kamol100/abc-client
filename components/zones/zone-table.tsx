"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { ZoneRow } from "@/components/zones/zone-type";
import { ZonesColumns } from "@/components/zones/zones-column";
import ZoneForm from "@/components/zones/zone-form";

const ZoneTable: FC = () => {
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
        useApiQuery<PaginatedApiResponse<ZoneRow>>({
            queryKey: ["zones"],
            url: "zones",
            params,
        });

    const zones = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? `${t("zone.title")} (${pagination.total})`
        : t("zone.title");

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "zones",
        features: {
            columns: true,
            add: ZoneForm,
        },
    };

    return (
        <DataTable
            error={listError}
            data={zones}
            setFilter={setFilter}
            columns={ZonesColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
        />
    );
};

export default ZoneTable;
