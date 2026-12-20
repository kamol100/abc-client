"use client";

import { FC, useMemo, useState } from "react";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { RoleColumns } from "./role-column";
import RoleForm from "./role-form";
import { RoleRow } from "./role-type";
import { useTranslation } from "react-i18next";

const RoleTable: FC = () => {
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
        useApiQuery<PaginatedApiResponse<RoleRow>>({
            queryKey: ["roles"],
            url: "roles",
            params,
        });

    console.log(data, 'data');

    const roles = data?.data.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? `${t("role.title_plural")} (${pagination.total})`
        : t("role.title_plural");

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "roles",
        features: {
            columns: true,
            add: RoleForm,
        },
    };

    return (
        <DataTable
            error={listError}
            data={roles}
            setFilter={setFilter}
            columns={RoleColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
        />
    );
};

export default RoleTable;
