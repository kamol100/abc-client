"use client";

import { ArrowLeft } from "lucide-react";
import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { useToolbarFit } from "@/components/data-table/toolbar/use-toolbar-fit";
import ClientInvoiceFilterSchema from "@/components/invoices/client-invoice-filter-schema";
import { clientInvoiceColumns } from "@/components/invoices/client-invoice-columns";
import { clientInvoiceQueryParams } from "@/components/invoices/client-invoice-params";
import InvoiceReports, { type InvoiceReportsDensity } from "@/components/invoices/invoice-reports";
import { InvoiceListApiResponse } from "@/components/invoices/invoice-type";
import MyButton from "@/components/my-button";
import { useSidebar } from "@/components/ui/sidebar";
import useApiQuery from "@/hooks/use-api-query";

// Toolbar fit level 0 and 1 show the totals in full; each level after that is one step narrower.
const REPORT_DENSITIES: InvoiceReportsDensity[] = ["full", "compact", "tight", "plain"];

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

    const { data, isLoading, isFetching, setCurrentPage } =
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
    const titleKey = "invoice.client_history.title";
    const fitKey = `${isLoading}|${pagination?.total}|${reports?.total_amount}|${reports?.discount}|${reports?.after_discount_amount}|${reports?.amount_paid}|${t(titleKey)}`;
    const { level: fitLevel, anchorRef: titleRef } = useToolbarFit(REPORT_DENSITIES.length + 1, fitKey);
    const reportsDensity: InvoiceReportsDensity = isMobile
        ? "grid"
        : REPORT_DENSITIES[Math.max(0, fitLevel - 1)] ?? "grid";
    const countOnly = fitLevel >= 1 && Boolean(pagination?.total);
    const titleText = pagination?.total
        ? `${t(titleKey)} (${pagination.total})`
        : t(titleKey);
    const toolbarTitle = (
        <span ref={titleRef} className="flex min-h-9 items-center whitespace-nowrap">
            {countOnly ? (
                // Count chip: the label gives its room to the totals. It stays for screen readers and on hover.
                <span
                    title={titleText}
                    className="flex h-9 min-w-9 items-center justify-center rounded-[var(--radius)] border border-border bg-background px-2.5 text-sm font-semibold tabular-nums"
                >
                    <span className="sr-only">{t(titleKey)} </span>
                    {pagination?.total}
                </span>
            ) : (
                titleText
            )}
        </span>
    );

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
