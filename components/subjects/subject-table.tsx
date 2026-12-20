"use client";

import { FC } from "react";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { SubjectColumns } from "./subject-column";
import SubjectForm from "./subject-form";
import { SubjectRow } from "./subject-type";
import { useTranslation } from "react-i18next";

const SubjectTable: FC = () => {
    const { t } = useTranslation();

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<SubjectRow>>({
            queryKey: ["subjects"],
            url: "subjects",
        });
    const subjects = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? `${t("subject.title_plural")} (${pagination.total})`
        : t("subject.title_plural");

    const toolbar: DataTableToolbarConfig = {
        page: "subjects",
        title: toolbarTitle,
        features: {
            columns: true,
            add: SubjectForm,
        },
    };

    return (
        <DataTable
            error={listError}
            data={subjects}
            columns={SubjectColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
        />
    );
};

export default SubjectTable;
