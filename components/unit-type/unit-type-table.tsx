"use client";

import { FC, useMemo, useState } from "react";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { UnitTypeColumns } from "./unit-type-column";
import UnitTypeForm from "./unit-type-form";
import { UnitTypeRow } from "./unit-type-type";
import { useTranslation } from "react-i18next";

const UnitTypeTable: FC = () => {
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
        useApiQuery<PaginatedApiResponse<UnitTypeRow>>({
            queryKey: ["unit-types"],
            url: "unit-types",
            params,
        });

    const unitTypes = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? `${t("unit_type.title_plural")} (${pagination.total})`
        : t("unit_type.title_plural");

    const toolbar: DataTableToolbarConfig = {
        page: "unit_types",
        title: toolbarTitle,
        features: {
            columns: true,
            add: UnitTypeForm,
        },
    };

    return (
        <DataTable
            error={listError}
            data={unitTypes}
            setFilter={setFilter}
            columns={UnitTypeColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
        />
    );
};

export default UnitTypeTable;
