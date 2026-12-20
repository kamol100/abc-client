"use client";

import { FC, useMemo, useState } from "react";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { CompanyRow } from "@/components/companies/company-type";
import { CompaniesColumns } from "@/components/companies/companies-column";
import CompanyForm from "@/components/companies/company-form";
import CompanyImportDialog from "@/components/companies/company-import-dialog";
import { useTranslation } from "react-i18next";

const CompanyTable: FC = () => {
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
        useApiQuery<PaginatedApiResponse<CompanyRow>>({
            queryKey: ["companies"],
            url: "companies",
            params,
        });

    const companies = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? t("company.title_plural") + ` (${pagination.total})`
        : t("company.title_plural");

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "companies",
        end: [
            { key: "company-import-dialog", node: <CompanyImportDialog /> },
        ],
        features: {
            columns: true,
            add: CompanyForm,
        },
    };

    return (
        <DataTable
            error={listError}
            data={companies}
            setFilter={setFilter}
            columns={CompaniesColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
        />
    );
};

export default CompanyTable;
