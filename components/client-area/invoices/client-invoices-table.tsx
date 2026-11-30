"use client";

import { FC, Suspense, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { useToolbarFit } from "@/components/data-table/toolbar/use-toolbar-fit";
import InvoiceReports, { type InvoiceReportsDensity } from "@/components/invoices/invoice-reports";
import { useSidebar } from "@/components/ui/sidebar";
import { InvoiceListApiResponse } from "@/components/invoices/invoice-type";
import { useClientInvoiceColumns } from "@/components/client-area/invoices/client-invoice-columns";
import ClientInvoiceFilterSchema from "@/components/client-area/invoices/client-invoice-filter-schema";
import BkashPaymentResultNotice from "@/components/bkash-payment/bkash-payment-result-notice";

// Toolbar fit level 0 and 1 show the totals in full; each level after that is one step narrower.
const REPORT_DENSITIES: InvoiceReportsDensity[] = ["full", "compact", "tight", "plain"];

const ClientInvoicesTable: FC = () => {
  const { t } = useTranslation();
  const { isMobile } = useSidebar();
  const columns = useClientInvoiceColumns();
  const [filterValue, setFilter] = useState<string | null>(null);

  const params = useMemo(() => {
    if (!filterValue) return undefined;
    return Object.fromEntries(
      new URLSearchParams(filterValue),
    ) as Record<string, string>;
  }, [filterValue]);

  const toolbarOptions = useMemo(
    () => ({ filter: ClientInvoiceFilterSchema() }),
    [],
  );

  const { data, isLoading, isFetching, setCurrentPage } =
    useApiQuery<InvoiceListApiResponse>({
      queryKey: ["client-invoices"],
      url: "client-invoices",
      params,
    });

  const invoices = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const reports = data?.data?.reports;

  // Same one-row fit as the invoice list: the title becomes a count chip first,
  // then the totals step down in density, then fall back to the grid.
  const titleKey = "invoice.title_plural";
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

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    center: [
      { key: "totals", node: <InvoiceReports reports={reports} isLoading={isLoading} layout="toolbar" density={reportsDensity} /> },
    ],
    page: null,  // Not a company list page: inline filter, no ⚙.
    features: {
      filter: toolbarOptions,
    },
  };

  return (
    <div className="space-y-4">
      <Suspense fallback={null}>
        <BkashPaymentResultNotice />
      </Suspense>
      <DataTable
        data={invoices}
        columns={columns}
        toolbar={toolbar}
        pagination={pagination}
        setCurrentPage={setCurrentPage}
        isLoading={isLoading || isFetching}
        isFetching={isFetching}
        setFilter={setFilter}
        queryKey="client-invoices"
      />
    </div>
  );
};

export default ClientInvoicesTable;
