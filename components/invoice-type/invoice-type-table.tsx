"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { usePermissions } from "@/context/app-provider";
import { useInvoiceTypeColumns } from "@/components/invoice-type/invoice-type-column";
import InvoiceTypeForm from "@/components/invoice-type/invoice-type-form";
import { InvoiceTypeRow } from "@/components/invoice-type/invoice-type-type";

const InvoiceTypeTable: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const columns = useInvoiceTypeColumns();

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<InvoiceTypeRow>>({
            queryKey: ["invoice-types"],
            url: "invoice-types",
        });

    const invoiceTypes = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? `${t("invoice_type.title_plural")} (${pagination.total})`
        : t("invoice_type.title_plural");

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "invoice_types",
        features: {
            columns: true,
            add: hasPermission("invoice-types.create") ? InvoiceTypeForm : undefined,
        },
    };

    return (
        <DataTable
            error={listError}
            data={invoiceTypes}
            columns={columns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="invoice-types"
        />
    );
};

export default InvoiceTypeTable;
