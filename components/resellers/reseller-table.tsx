"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import MyButton from "@/components/my-button";
import { useSidebar } from "@/components/ui/sidebar";
import { usePermissions } from "@/context/app-provider";
import { useResellerColumns } from "@/components/resellers/reseller-column";
import ResellerFilterSchema from "@/components/resellers/reseller-filter-schema";
import { ResellerRow } from "@/components/resellers/reseller-type";
import ResellerImportDialog from "@/components/resellers/reseller-import-dialog";

const ResellerTable: FC = () => {
    const { t } = useTranslation();
    const { isMobile } = useSidebar();
    const { hasPermission } = usePermissions();
    const columns = useResellerColumns();
    const [filterValue, setFilter] = useState<string | null>(null);

    const params = useMemo(
        () =>
            filterValue
                ? Object.fromEntries(new URLSearchParams(filterValue))
                : undefined,
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<ResellerRow>>({
            queryKey: ["resellers"],
            url: "resellers",
            params,
        });

    const resellers = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const toolbarOptions = {
        filter: ResellerFilterSchema(),
    };

    const FormLink = () => (
        <MyButton
            action="add"
            size="default"
            variant="default"
            title={isMobile ? undefined : t("common.add")}
            url="/resellers/create"
        />
    );


    const toolbarTitle = pagination?.total
        ? `${t("reseller.title_plural")} (${pagination.total})`
        : t("reseller.title_plural");

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "resellers",
        features: {
            columns: true,
            filter: toolbarOptions,
            add: hasPermission("resellers.create") ? FormLink : undefined,
        },
    };

    return (
        <DataTable
            error={listError}
            data={resellers}
            setFilter={setFilter}
            columns={columns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading || isFetching}
            isFetching={isFetching}
            queryKey="resellers"
        />
    );
};

export default ResellerTable;
