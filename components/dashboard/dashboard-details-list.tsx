"use client";

import { useMemo, useState } from "react";
import { Banknote } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import StatChips from "@/components/stat-chips";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { toNumber } from "@/lib/helper/helper";

type ListPayload<Row> = {
  data: Row[];
  pagination: Pagination;
  reports?: { amount?: number | string } | null;
};

type Props<Row> = {
  /** A `dashboard-...-details` endpoint. */
  url: string;
  /** Also the cache key of the list. */
  queryKey: string;
  /** The card line the list was opened from. */
  period: string;
  columns: ColumnDef<Row>[];
  filterSchema: FieldConfig[];
  /** Translation key of the total chip. */
  totalLabel: string;
};

/**
 * The rows behind one line of a dashboard money card, with the filtered total.
 * The API uses the card's own query, so with no other filter the total equals the card line.
 */
export default function DashboardDetailsList<Row>({ url, queryKey, period, columns, filterSchema, totalLabel }: Props<Row>) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<string | null>(null);
  const params = useMemo(
    () => ({ ...(filter ? Object.fromEntries(new URLSearchParams(filter)) : {}), period }),
    [filter, period],
  );

  const { data, isLoading, isFetching, isError, setCurrentPage, error: listError } = useApiQuery<ApiResponse<ListPayload<Row>>>({
    queryKey: [queryKey],
    url,
    params,
  });

  const rows = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const toolbarFilter = useMemo(() => ({ filter: filterSchema }), [filterSchema]);

  const toolbar: DataTableToolbarConfig = {
    // Always rendered, so the toolbar does not move when the total arrives.
    center: [
      {
        key: "total",
        // One chip and no title: it always fits on one row.
        node: (
          <StatChips
            items={[{ key: "total", label: totalLabel, icon: Banknote, amount: toNumber(data?.data?.reports?.amount) }]}
            isLoading={isLoading}
            layout="toolbar"
            density="full"
          />
        ),
      },
    ],
    page: null, // Not a company list page: inline filter, no ⚙.
    features: {
      layoutToggle: false,
      filter: toolbarFilter,
    },
  };

  if (isError) {
    return <p className="py-6 text-center text-sm text-destructive">{t("common.failed_to_load_data")}</p>;
  }

  return (
    <DataTable
      error={listError}
      data={rows}
      columns={columns}
      setFilter={setFilter}
      toolbar={toolbar}
      pagination={pagination}
      setCurrentPage={setCurrentPage}
      isLoading={isLoading}
      isFetching={isFetching}
      queryKey={queryKey}
    />
  );
}
