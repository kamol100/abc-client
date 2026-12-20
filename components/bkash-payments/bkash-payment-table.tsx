"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { BkashPaymentColumns } from "@/components/bkash-payments/bkash-payment-column";
import { BkashPaymentFilterSchema } from "@/components/bkash-payments/bkash-payment-filter-schema";
import BkashPaymentReportsChips from "@/components/bkash-payments/bkash-payment-reports";
import { BkashPaymentReportsSchema, type BkashPaymentRow } from "@/components/bkash-payments/bkash-payment-type";
import { useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";

const BkashPaymentTable: FC = () => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const { isMobile } = useSidebar();
  const canRetry = hasPermission("bkash-payments.retry");
  const canDelete = hasPermission("bkash-payments.delete");
  const [filterValue, setFilter] = useState<string | null>(null);
  const params = useMemo(
    () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
    [filterValue],
  );

  const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<PaginatedApiResponse<BkashPaymentRow>>({
    queryKey: ["bkash-payments"],
    url: "bkash-payments",
    params,
  });

  const payments = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const columns = useMemo(() => BkashPaymentColumns(canRetry, canDelete), [canRetry, canDelete]);
  const reports = useMemo(() => {
    const parsed = BkashPaymentReportsSchema.safeParse((data?.data as { reports?: unknown } | undefined)?.reports);
    return parsed.success ? parsed.data : null;
  }, [data]);

  // One toolbar row, as on the invoice list.
  const { title, density } = useStatChipsToolbar({
    title: t("bkash_payment.title_plural"),
    total: pagination?.total,
    isMobile,
    fitKey: `${isLoading}|${JSON.stringify(reports)}`,
  });

  const toolbar: DataTableToolbarConfig = {
    title,
    center: [{
      key: "status-totals",
      node: <BkashPaymentReportsChips reports={reports} isLoading={isLoading} density={density} />,
      // Inline filter: the open filter row takes the toolbar's place, chips included.
      inFilterRow: false,
    }],
    // ⚙ settings dialog with the filter position (inline / below), like the other list pages.
    page: "bkash_payments",
    features: {
      columns: true,
      filter: { filter: BkashPaymentFilterSchema },
    },
  };

  return (
    <DataTable
      error={listError}
      data={payments}
      setFilter={setFilter}
      columns={columns}
      toolbar={toolbar}
      pagination={pagination}
      setCurrentPage={setCurrentPage}
      isLoading={isLoading}
      isFetching={isFetching}
    />
  );
};

export default BkashPaymentTable;
