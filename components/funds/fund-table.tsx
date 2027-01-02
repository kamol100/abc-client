"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Landmark } from "lucide-react";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import FundFilterSchema from "@/components/funds/fund-filter-schema";
import FundForm from "@/components/funds/fund-form";
import { FUND_PRINT_REPORT } from "@/components/funds/fund-print";
import FundStatement from "@/components/funds/fund-statement";
import { getFundColumns } from "@/components/funds/fund-column";
import { FundReport, FundRow } from "@/components/funds/fund-type";
import StatChips, { useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";
import MyButton from "@/components/my-button";
import { usePermissions } from "@/context/app-provider";
import { toNumber } from "@/lib/helper/helper";

type FundListPayload = {
  data: FundRow[];
  pagination: Pagination;
  report?: FundReport | null;
  reports?: { total_balance?: number | string } | null;
};

type FundTableProps = {
  toolbarTitleKey?: string;
  showCreateAction?: boolean;
};

const FundTable: FC<FundTableProps> = ({
  toolbarTitleKey = "fund.title_plural",
  showCreateAction = true,
}) => {
  const { t } = useTranslation();
  const [filterValue, setFilter] = useState<string | null>(null);

  const params = useMemo(
    () =>
      filterValue
        ? Object.fromEntries(new URLSearchParams(filterValue))
        : undefined,
    [filterValue]
  );

  const { data, isLoading, isFetching, isError, refetch, setCurrentPage, error: listError } =
    useApiQuery<ApiResponse<FundListPayload>>({
      queryKey: ["funds"],
      url: "funds",
      params,
    });

  const funds = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  useEffect(() => {
    if (pagination && pagination.current_page > Math.max(1, pagination.total_pages)) {
      setCurrentPage(1);
    }
  }, [pagination, setCurrentPage]);

  const totalBalance =
    data?.data?.report?.total_balance ??
    data?.data?.reports?.total_balance ??
    0;

  const { isMobile } = useSidebar();
  const { hasPermission } = usePermissions();
  // One toolbar row, as on the invoice list.
  const { title: toolbarTitle, density } = useStatChipsToolbar({
    title: t(toolbarTitleKey),
    total: pagination?.total,
    isMobile,
    fitKey: `${isLoading}|${totalBalance}`,
  });

  const toolbarOptions = useMemo(
    () => ({
      filter: FundFilterSchema(),
      watchFields: ["name", "account_number"],
    }),
    []
  );

  const columns = useMemo(() => getFundColumns(() => pagination), [pagination]);

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    center: [
      {
        key: "balance",
        node: (
          <StatChips
            items={[{ key: "balance", label: "fund.balance.label", icon: Landmark, amount: toNumber(totalBalance) }]}
            isLoading={isLoading}
            layout="toolbar"
            density={density}
          />
        ),
      },
    ],
    end: [
      {
        key: "statement",
        node: <FundStatement />,
        show: hasPermission("fund-transactions.statement"),
      },
    ],
    page: "funds",
    features: {
      columns: true,
      filter: toolbarOptions,
      print: FUND_PRINT_REPORT,
      add: showCreateAction ? FundForm : undefined,
    },
  };

  return (
    <div className="space-y-4">
      {isError && (
        <div role="alert" className="flex min-h-10 items-center gap-2 text-destructive">
          <span>{t("fund.load_error")}</span>
          <MyButton onClick={() => void refetch()}>{t("fund.retry")}</MyButton>
        </div>
      )}
      <DataTable
        error={listError}
        data={funds}
        columns={columns}
        setFilter={setFilter}
        toolbar={toolbar}
        pagination={pagination}
        setCurrentPage={setCurrentPage}
        isLoading={isLoading}
        isFetching={isFetching}
        queryKey="funds"
      />
    </div>
  );
};

export default FundTable;
