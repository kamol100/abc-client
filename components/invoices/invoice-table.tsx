"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { useStatChipsToolbar } from "@/components/stat-chips";
import MyButton from "@/components/my-button";
import { useSidebar } from "@/components/ui/sidebar";
import { usePermissions } from "@/context/app-provider";
import { useInvoiceColumns } from "./invoice-column";
import InvoiceFilterSchema from "./invoice-filter-schema";
import InvoiceReports from "./invoice-reports";
import { InvoiceListApiResponse } from "./invoice-type";

type InvoiceTableProps = {
    toolbarTitleKey?: string;
    showCreateAction?: boolean;
    filterValue?: string;
    tableToolBar?: boolean;
    reportsToolbar?: boolean;
    /** Client view: the client's wallet balance, shown as an "Advance Payment" chip with the totals. */
    advancePayment?: number | string | null;
    /** Details view: show this many rows; the rest of the page scrolls inside the table. */
    maxVisibleRows?: number;
    /** Details view: false holds the request back (the list is far down the page); it shows as loading. */
    enabled?: boolean;
};

const InvoiceTable: FC<InvoiceTableProps> = ({
    toolbarTitleKey = "invoice.title_plural",
    showCreateAction = true,
    filterValue = null,
    tableToolBar = true,
    reportsToolbar = true,
    advancePayment,
    maxVisibleRows,
    enabled = true,
}) => {
    const { t } = useTranslation();
    const { isMobile } = useSidebar();
    const { hasPermission } = usePermissions();
    const columns = useInvoiceColumns();
    const [filter, setFilter] = useState<string | null>(filterValue);

    const params = useMemo(
        () => {
            const queryParams: Record<string, string> = filter
                ? (Object.fromEntries(new URLSearchParams(filter)) as Record<string, string>)
                : {};

            // Keep backward compatibility for APIs expecting trackID.
            if (queryParams.track_id && !queryParams.trackID) {
                queryParams.trackID = queryParams.track_id;
            }

            if (!reportsToolbar) {
                queryParams.include_reports = "0";
            }

            return Object.keys(queryParams).length > 0 ? queryParams : undefined;
        },
        [filter, reportsToolbar],
    );

    const { data, isLoading: queryLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<InvoiceListApiResponse>({
        queryKey: ["invoices"],
        url: "invoices",
        params,
        enabled,
    });
    // Held back: the same look as loading, so nothing changes size when the request starts.
    const isLoading = queryLoading || !enabled;

    const invoices = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const reports = data?.data?.reports;

    const toolbarOptions = useMemo(
        () => ({
            filter: InvoiceFilterSchema(),
            filter_row: 2,
        }),
        [],
    );

    // One toolbar row: the title becomes a count chip, then the totals get narrower (see useStatChipsToolbar).
    const { title: toolbarTitle, density: reportsDensity } = useStatChipsToolbar({
        title: t(toolbarTitleKey),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${reports?.total_amount}|${reports?.discount}|${reports?.after_discount_amount}|${reports?.amount_paid}`,
    });

    const CreateButton = () => (
        <MyButton
            action="add"
            size="default"
            variant="default"
            title={isMobile ? undefined : t("common.add")}
            url="/invoices/create"
        />
    );


    const toolbar: DataTableToolbarConfig | false = tableToolBar ? {
        title: toolbarTitle,
        center: reportsToolbar
            ? [{ key: "totals", node: <InvoiceReports reports={reports} isLoading={isLoading} layout="toolbar" density={reportsDensity} /> }]
            : undefined,
        page: "invoices",
        features: {
            columns: true,
            filter: toolbarOptions,
            add: hasPermission("invoices.create") && showCreateAction
                ? CreateButton
                : undefined,
        },
    } : false;

    return (
        <div className="space-y-4">
            {/* Without the toolbar (client view), the totals sit above the table. */}
            {reportsToolbar && !tableToolBar && (
                <InvoiceReports reports={reports} isLoading={isLoading} advancePayment={advancePayment} />
            )}

            <DataTable
                error={listError}
                maxVisibleRows={maxVisibleRows}
                data={invoices}
                setFilter={setFilter}
                columns={columns}
                toolbar={toolbar}
                // Without the toolbar (client view tab) the row actions still follow the invoices list's setting.
                rowActionsPage="invoices"
                pagination={pagination}
                setCurrentPage={setCurrentPage}
                isLoading={isLoading}
                isFetching={isFetching}
                queryKey="invoices"
            />
        </div>
    );
};

export default InvoiceTable;
