"use client";

import { useCallback, useId, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { useTranslation } from "react-i18next";
import { DateRangeInput } from "@/components/controls/date-range-input";
import { DataTable } from "@/components/data-table/data-table";
import PillTabs from "@/components/pill-tabs";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import {
    useInvoiceDueZoneBillColumns,
    useInvoiceDueZoneColumns,
    useZoneLabel,
} from "@/components/reports/invoice-due-zone/invoice-due-zone-columns";
import { InvoiceDueZoneBillFilterSchema } from "@/components/reports/invoice-due-zone/invoice-due-zone-filter-schema";
import {
    InvoiceDueZoneBillSchema,
    InvoiceDueZoneSummarySchema,
    type InvoiceDueZoneBill,
    type InvoiceDueZoneKey,
    type InvoiceDueZoneTableRow,
    createDateParam,
    zoneParam,
    zoneTableRows,
} from "@/components/reports/invoice-due-zone/invoice-due-zone-type";
import useApiQuery, { type PaginatedApiResponse, type ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";

type ReportTab = "zones" | "bills";

/**
 * The page frame makes this report a flex column; the open panel fills it so its table scrolls
 * inside. `flex` goes on the open panel only, so it never overrides the closed one's `hidden`.
 */
const panelClass = (open: boolean) => cn("min-h-0 flex-1 flex-col", open && "flex");

function queryParams(filter: string | null): Record<string, string> {
    if (!filter) return {};
    return Object.fromEntries(new URLSearchParams(filter));
}

/**
 * Invoice due zone wise, in two tabs: money still owed on client bills per zone, and the bills
 * of the chosen zone a page at a time. Picking a zone opens the bills tab. The invoice date beside
 * the tabs filters both lists, so the bills always match the zone totals. Both tables stay mounted,
 * so filters and pages survive a tab switch.
 */
export default function InvoiceDueZoneReport() {
    const { t } = useTranslation();
    const zoneLabel = useZoneLabel();
    const dateId = useId();
    const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
    const [billFilter, setBillFilter] = useState<string | null>(null);
    const [selected, setSelected] = useState<InvoiceDueZoneKey>("all");
    const [tab, setTab] = useState<ReportTab>("zones");

    const dateParams = useMemo(() => {
        const createDate = createDateParam(dateRange);
        return createDate ? { create_date: createDate } : {};
    }, [dateRange]);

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

    const onSelect = useCallback((key: InvoiceDueZoneKey) => {
        setSelected(key);
        setTab("bills");
    }, []);
    const zoneColumns = useInvoiceDueZoneColumns(selected, onSelect);
    const billColumns = useInvoiceDueZoneBillColumns();

    const zoneToolbar: DataTableToolbarConfig = useMemo(
        () => ({
            title: t("invoice_due_zone.zones_title"),
            // The invoice date sits beside the tabs, shared with the bill list.
            features: { columns: true, layoutToggle: false },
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

    const tabs = useMemo(
        () =>
            [
                { value: "zones", label: t("invoice_due_zone.tabs.zones") },
                { value: "bills", label: t("invoice_due_zone.tabs.bills") },
            ] as const,
        [t],
    );

    return (
        <div className="space-y-4 pl-0.5">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                <PillTabs label={t("invoice_due_zone.tabs.label")} value={tab} items={tabs} onChange={setTab} />
                <div className="w-full min-w-0 sm:w-64">
                    <DateRangeInput
                        id={dateId}
                        value={dateRange}
                        onChange={setDateRange}
                        onClear={() => setDateRange(undefined)}
                        placeholder={t("invoice_due_zone.filters.create_date")}
                        clearable
                        hideIconWhenSelected={false}
                    />
                </div>
            </div>
            <div
                role="tabpanel"
                aria-label={t("invoice_due_zone.tabs.zones")}
                hidden={tab !== "zones"}
                className={panelClass(tab === "zones")}
            >
                <DataTable<InvoiceDueZoneTableRow, unknown>
                    data={zoneRows}
                    columns={zoneColumns}
                    toolbar={zoneToolbar}
                    isLoading={summaryQuery.isLoading}
                    isFetching={summaryQuery.isFetching}
                    error={summaryQuery.error}
                    emptyMessage="invoice_due_zone.empty"
                    getRowId={(row) => String(row.key)}
                    queryKey="invoice-due-zone"
                />
            </div>
            <div
                role="tabpanel"
                aria-label={t("invoice_due_zone.tabs.bills")}
                hidden={tab !== "bills"}
                className={panelClass(tab === "bills")}
            >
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
        </div>
    );
}
