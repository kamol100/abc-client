"use client";

import { FC, Suspense, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { useStatChipsToolbar } from "@/components/stat-chips";
import InvoiceReports from "@/components/invoices/invoice-reports";
import { useSidebar } from "@/components/ui/sidebar";
import { InvoiceListApiResponse } from "@/components/invoices/invoice-type";
import { useClientInvoiceColumns } from "@/components/client-area/invoices/client-invoice-columns";
import ClientInvoiceFilterSchema from "@/components/client-area/invoices/client-invoice-filter-schema";
import BkashPaymentResultNotice from "@/components/bkash-payment/bkash-payment-result-notice";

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

  const { data, isLoading, isFetching, setCurrentPage, error: listError } =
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
  const { title: toolbarTitle, density: reportsDensity } = useStatChipsToolbar({
    title: t("invoice.title_plural"),
    total: pagination?.total,
    isMobile,
    fitKey: `${isLoading}|${reports?.total_amount}|${reports?.discount}|${reports?.after_discount_amount}|${reports?.amount_paid}`,
  });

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
        error={listError}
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
