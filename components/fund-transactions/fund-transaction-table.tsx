"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import FundTransactionForm from "@/components/fund-transactions/fund-transaction-form";
import FundTransactionFilterSchema from "@/components/fund-transactions/fund-transaction-filter-schema";
import { getFundTransactionColumns } from "@/components/fund-transactions/fund-transaction-column";
import FundTransactionReports from "@/components/fund-transactions/fund-transaction-reports";
import { fundTransactionPrintReport } from "@/components/fund-transactions/fund-transaction-print";
import { FundTransactionListPayload } from "@/components/fund-transactions/fund-transaction-type";
import { useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";

type FundTransactionTarget = {
  id: string | number;
  name?: string | null;
  balance?: number | string | null;
};

type FundTransactionTableProps = {
  apiUrl?: string;
  queryKey?: string;
  includeFundFilter?: boolean;
  showFundColumn?: boolean;
  hideCreateAction?: boolean;
  /** Only add, filter and columns: no ⚙ settings or layout toggle (e.g. inside a dialog). */
  minimalToolbar?: boolean;
  fund?: FundTransactionTarget;
};

const FundTransactionTable: FC<FundTransactionTableProps> = ({
  apiUrl = "fund-transactions",
  queryKey = "fund-transactions",
  includeFundFilter = true,
  showFundColumn = true,
  hideCreateAction = false,
  minimalToolbar = false,
  fund,
}) => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const [filterValue, setFilter] = useState<string | null>(null);

  const params = useMemo(
    () =>
      filterValue
        ? Object.fromEntries(new URLSearchParams(filterValue))
        : undefined,
    [filterValue]
  );

  const { data, isLoading, isFetching, setCurrentPage, error: listError } =
    useApiQuery<ApiResponse<FundTransactionListPayload>>({
      queryKey: [queryKey],
      url: apiUrl,
      params,
    });

  const transactions = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const typeTotals = data?.data?.reports?.type_totals;

  const { isMobile } = useSidebar();
  // One toolbar row, as on the invoice list.
  const { title: toolbarTitle, density } = useStatChipsToolbar({
    title: t("fund_transaction.title_plural"),
    total: pagination?.total,
    isMobile,
    fitKey: `${isLoading}|${JSON.stringify(typeTotals ?? null)}`,
  });

  const toolbarOptions = useMemo(
    () => ({
      filter: FundTransactionFilterSchema(includeFundFilter),
      watchFields: ["created_at"],
    }),
    [includeFundFilter]
  );

  const printReport = useMemo(
    () => fundTransactionPrintReport({ url: apiUrl, showFund: showFundColumn }),
    [apiUrl, showFundColumn]
  );

  const columns = useMemo(
    () => getFundTransactionColumns(showFundColumn),
    [showFundColumn]
  );

  const CreateAction = useMemo(() => {
    if (hideCreateAction || !hasPermission("fund-transactions.create")) {
      return undefined;
    }

    const invalidateKeys = ["funds", "fund-transactions", queryKey]
      .filter((key, index, keys) => Boolean(key) && keys.indexOf(key) === index)
      .join(",");

    const AddTransaction = () => (
      <FundTransactionForm
        fundId={fund?.id}
        fundName={fund?.name}
        fundBalance={fund?.balance}
        queryKey={invalidateKeys}
      />
    );

    return AddTransaction;
  }, [fund?.balance, fund?.id, fund?.name, hasPermission, hideCreateAction, queryKey]);

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    center: [
      {
        key: "type-totals",
        node: <FundTransactionReports totals={typeTotals} isLoading={isLoading} density={density} />,
      },
    ],
    page: "fund_transactions",
    features: {
      columns: true,
      settings: !minimalToolbar,
      layoutToggle: !minimalToolbar,
      filter: toolbarOptions,
      print: printReport,
      add: CreateAction,
    },
  };

  return (
    <DataTable
      error={listError}
      data={transactions}
      columns={columns}
      setFilter={setFilter}
      toolbar={toolbar}
      pagination={pagination}
      setCurrentPage={setCurrentPage}
      isLoading={isLoading || isFetching}
      isFetching={isFetching}
      queryKey={queryKey}
    />
  );
};

export default FundTransactionTable;
