"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import {
    useInvoiceDueZoneBillColumns,
    useInvoiceDueZoneColumns,
    useZoneLabel,
} from "@/components/reports/invoice-due-zone/invoice-due-zone-columns";
import {
    InvoiceDueZoneBillFilterSchema,
    InvoiceDueZoneFilterSchema,
} from "@/components/reports/invoice-due-zone/invoice-due-zone-filter-schema";
import {
    InvoiceDueZoneBillSchema,
    InvoiceDueZoneSummarySchema,
    type InvoiceDueZoneBill,
    type InvoiceDueZoneKey,
    type InvoiceDueZoneTableRow,
    zoneParam,
    zoneTableRows,
} from "@/components/reports/invoice-due-zone/invoice-due-zone-type";
import useApiQuery, { type PaginatedApiResponse, type ApiResponse } from "@/hooks/use-api-query";

/** Zone rows shown before the zone table scrolls: keeps the bill list below in one place. */
const ZONE_ROWS_VISIBLE = 8;

function queryParams(filter: string | null): Record<string, string> {
    if (!filter) return {};
    return Object.fromEntries(new URLSearchParams(filter));
}

/**
 * Invoice due zone wise: money still owed on client bills, per zone (top), and the bills of
 * the chosen zone a page at a time (below). The date filter on the zone table applies to both.
 */
export default function InvoiceDueZoneReport() {
    const { t } = useTranslation();
    const zoneLabel = useZoneLabel();
    const [zoneFilter, setZoneFilter] = useState<string | null>(null);
    const [billFilter, setBillFilter] = useState<string | null>(null);
    const [selected, setSelected] = useState<InvoiceDueZoneKey>("all");

    const dateParams = useMemo(() => {
        const createDate = queryParams(zoneFilter).create_date;
        return createDate ? { create_date: createDate } : {};
    }, [zoneFilter]);

    const summaryQuery = useApiQuery<ApiResponse<unknown>>({
        queryKey: ["invoice-due-zone"],
        url: "reports/invoice-due-zone",
        params: dateParams,
        pagination: false,
    });
    const summary = useMemo(() => InvoiceDueZoneSummarySchema.parse(summaryQuery.data?.data ?? {}), [summaryQuery.data]);
    const zoneRows = useMemo(() => zoneTableRows(summary), [summary]);

    const billParams = useMemo(() => {
        const zone = zoneParam(selected);
        return { ...dateParams, ...queryParams(billFilter), ...(zone ? { zone_id: zone } : {}) };
    }, [billFilter, dateParams, selected]);

    const billQuery = useApiQuery<PaginatedApiResponse<unknown>>({
        queryKey: ["invoice-due-zone-invoices"],
        url: "reports/invoice-due-zone/invoices",
        params: billParams,
    });
    const bills = useMemo<InvoiceDueZoneBill[]>(() => {
        const rows = billQuery.data?.data?.data;
        if (!Array.isArray(rows)) return [];
        return rows.flatMap((row) => {
            const parsed = InvoiceDueZoneBillSchema.safeParse(row);
            return parsed.success ? [parsed.data] : [];
        });
    }, [billQuery.data]);

    const onSelect = useCallback((key: InvoiceDueZoneKey) => setSelected(key), []);
    const zoneColumns = useInvoiceDueZoneColumns(selected, onSelect);
    const billColumns = useInvoiceDueZoneBillColumns();

    const zoneToolbar: DataTableToolbarConfig = useMemo(
        () => ({
            title: t("invoice_due_zone.zones_title"),
            page: null, // A report, not a company list page: inline filter, no ⚙.
            features: { columns: true, layoutToggle: false, filter: { filter: InvoiceDueZoneFilterSchema() } },
        }),
        [t],
    );

    const selectedRow = zoneRows.find((row) => row.key === selected);
    const selectedName = selectedRow ? zoneLabel(selectedRow) : zoneLabel({ key: selected, zone: null });
    const billToolbar: DataTableToolbarConfig = useMemo(
        () => ({
            title: t("invoice_due_zone.bills_title", { zone: selectedName }),
            page: null,
            features: { columns: true, layoutToggle: false, filter: { filter: InvoiceDueZoneBillFilterSchema() } },
        }),
        [selectedName, t],
    );

    return (
        <div className="space-y-4 pl-0.5">
            <DataTable<InvoiceDueZoneTableRow, unknown>
                data={zoneRows}
                columns={zoneColumns}
                toolbar={zoneToolbar}
                setFilter={setZoneFilter}
                isLoading={summaryQuery.isLoading}
                isFetching={summaryQuery.isFetching}
                error={summaryQuery.error}
                maxVisibleRows={ZONE_ROWS_VISIBLE}
                emptyMessage="invoice_due_zone.empty"
                getRowId={(row) => String(row.key)}
                queryKey="invoice-due-zone"
            />
            <DataTable<InvoiceDueZoneBill, unknown>
                data={bills}
                columns={billColumns}
                toolbar={billToolbar}
                setFilter={setBillFilter}
                pagination={billQuery.data?.data?.pagination}
                setCurrentPage={billQuery.setCurrentPage}
                isLoading={billQuery.isLoading}
                isFetching={billQuery.isFetching}
                error={billQuery.error}
                emptyMessage="invoice_due_zone.empty"
                getRowId={(row) => row.uuid}
                queryKey="invoice-due-zone-invoices"
            />
        </div>
    );
}
