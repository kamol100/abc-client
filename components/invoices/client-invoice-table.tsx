"use client";

import { ArrowLeft } from "lucide-react";
import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { useStatChipsToolbar } from "@/components/stat-chips";
import ClientInvoiceFilterSchema from "@/components/invoices/client-invoice-filter-schema";
import { clientInvoiceColumns } from "@/components/invoices/client-invoice-columns";
import { clientInvoiceQueryParams } from "@/components/invoices/client-invoice-params";
import InvoiceReports from "@/components/invoices/invoice-reports";
import { InvoiceListApiResponse } from "@/components/invoices/invoice-type";
import MyButton from "@/components/my-button";
import { useSidebar } from "@/components/ui/sidebar";
import useApiQuery from "@/hooks/use-api-query";

interface Props {
    clientId: string;
}

const ClientInvoiceTable: FC<Props> = ({ clientId }) => {
    const { t } = useTranslation();
    const { isMobile } = useSidebar();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => clientInvoiceQueryParams(clientId, filterValue),
        [clientId, filterValue],
    );

    const toolbarOptions = useMemo(
        () => ({
            filter: ClientInvoiceFilterSchema(),
        }),
        [],
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<InvoiceListApiResponse>({
            queryKey: ["invoices", "client", clientId],
            url: "invoices",
            params,
        });

    const invoices = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const reports = data?.data?.reports;

    // Same one-row fit as the invoice list: the title becomes a count chip first,
    // then the totals step down in density, then fall back to the grid.
    const { title: toolbarTitle, density: reportsDensity } = useStatChipsToolbar({
        title: t("invoice.client_history.title"),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${reports?.total_amount}|${reports?.discount}|${reports?.after_discount_amount}|${reports?.amount_paid}`,
    });

    const BackButton = () => (
        <MyButton
            action="cancel"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            url="/clients"
            aria-label={t("invoice.client_history.title")}
        >
            <ArrowLeft className="h-4 w-4" />
        </MyButton>
    );

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        center: isLoading || reports
            ? [{ key: "totals", node: <InvoiceReports reports={reports} isLoading={isLoading} layout="toolbar" density={reportsDensity} /> }]
            : undefined,
        page: "client_invoices",
        features: {
            filter: toolbarOptions,
            add: BackButton,
        },
    };

    return (
        <div className="space-y-4">
            <DataTable
                error={listError}
                data={invoices}
                columns={clientInvoiceColumns}
                pagination={pagination}
                setCurrentPage={setCurrentPage}
                isLoading={isLoading}
                isFetching={isFetching}
                setFilter={(value) => setFilter(value)}
                toolbar={toolbar}
                queryKey="invoices"
            />
        </div>
    );
};

export default ClientInvoiceTable;
