"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { getCommunicationLogColumns } from "./communication-log-column";
import CommunicationLogFilterSchema from "./communication-log-filter-schema";
import type { CommunicationLogRow } from "./communication-log-type";

const CommunicationLogTable: FC = () => {
  const { t } = useTranslation();
  const [filterValue, setFilter] = useState<string | null>(null);

  const params = useMemo(
    () =>
      filterValue
        ? Object.fromEntries(new URLSearchParams(filterValue))
        : undefined,
    [filterValue]
  );

  const { data, isLoading, isFetching, isPlaceholderData, setCurrentPage, error: listError } =
    useApiQuery<PaginatedApiResponse<CommunicationLogRow>>({
      queryKey: ["communicationLogs"],
      url: "communication-logs",
      params,
      // New sends and status changes show up without a reload. The timed refresh is
      // silent: the rows stay on screen (no skeleton) and are swapped when it returns.
      refetchInterval: 60_000,
    });

  const logs = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;

  const columns = useMemo(
    () => getCommunicationLogColumns(() => pagination),
    [pagination]
  );

  useEffect(() => {
    if (!filterValue?.includes("#")) {
      setCurrentPage(1);
    }
  }, [filterValue, setCurrentPage]);

  const toolbarTitle = pagination?.total
    ? t("communication_log.title_plural_count", { count: pagination.total })
    : t("communication_log.title_plural");

  const toolbarOptions = useMemo(
    () => ({
      filter: CommunicationLogFilterSchema(),
      watchFields: [
        "any",
        "channel",
        "sms_type",
        "status",
        "sent_at",
      ],
    }),
    []
  );

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    page: "communication_logs",
    features: {
      columns: true,
      filter: toolbarOptions,
    },
  };

  return (
    <DataTable
      error={listError}
      data={logs}
      columns={columns}
      setFilter={setFilter}
      toolbar={toolbar}
      pagination={pagination}
      setCurrentPage={setCurrentPage}
      // Skeleton only while the rows on screen are not this filter/page yet
      // (first load, or the previous page kept as placeholder), never on the timed refresh.
      isLoading={isLoading || isPlaceholderData}
      isFetching={isFetching}
      queryKey="communicationLogs"
      getRowId={(log) => String(log.id)}
    />
  );
};

export default CommunicationLogTable;
