"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { BkashPaymentColumns } from "@/components/bkash-payments/bkash-payment-column";
import { BkashPaymentFilterSchema } from "@/components/bkash-payments/bkash-payment-filter-schema";
import type { BkashPaymentRow } from "@/components/bkash-payments/bkash-payment-type";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";

const BkashPaymentTable: FC = () => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canRetry = hasPermission("bkash-payments.retry");
  const [filterValue, setFilter] = useState<string | null>(null);
  const params = useMemo(
    () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
    [filterValue],
  );

  const { data, isLoading, isFetching, setCurrentPage } = useApiQuery<PaginatedApiResponse<BkashPaymentRow>>({
    queryKey: ["bkash-payments"],
    url: "bkash-payments",
    params,
  });

  const payments = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const columns = useMemo(() => BkashPaymentColumns(canRetry), [canRetry]);

  const toolbar: DataTableToolbarConfig = {
    title: pagination?.total
      ? `${t("bkash_payment.title_plural")} (${pagination.total})`
      : t("bkash_payment.title_plural"),
    // No per-page filter position setting for this list.
    page: null,
    features: {
      columns: true,
      filter: { filter: BkashPaymentFilterSchema },
    },
  };

  return (
    <DataTable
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
