"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import PillTabs from "@/components/pill-tabs";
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
 * of the chosen zone a page at a time. Picking a zone opens the bills tab. The date filter on the
 * zone tab applies to both. Both tables stay mounted, so filters and pages survive a tab switch.
 */
export default function InvoiceDueZoneReport() {
    const { t } = useTranslation();
    const zoneLabel = useZoneLabel();
    const [zoneFilter, setZoneFilter] = useState<string | null>(null);
    const [billFilter, setBillFilter] = useState<string | null>(null);
    const [selected, setSelected] = useState<InvoiceDueZoneKey>("all");
    const [tab, setTab] = useState<ReportTab>("zones");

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

    const onSelect = useCallback((key: InvoiceDueZoneKey) => {
        setSelected(key);
        setTab("bills");
    }, []);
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
            <PillTabs
                label={t("invoice_due_zone.tabs.label")}
                value={tab}
                items={tabs}
                onChange={setTab}
                className="shrink-0 self-start"
            />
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
                    setFilter={setZoneFilter}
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
