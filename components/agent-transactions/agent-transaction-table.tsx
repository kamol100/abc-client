"use client";

import { FC, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import MyButton from "@/components/my-button";
import AgentTransactionReports, {
  type AgentTransactionReportsData,
} from "@/components/agent-transactions/agent-transaction-reports";
import AgentTransactionFilterSchema from "@/components/agent-transactions/agent-transaction-filter-schema";
import { getAgentTransactionColumns } from "@/components/agent-transactions/agent-transaction-column";
import { AgentTransactionRow } from "@/components/agent-transactions/agent-transaction-type";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { ApiResponse, PaginatedData } from "@/hooks/use-api-query";
import { useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";

type AgentTransactionListResponse = ApiResponse<
  PaginatedData<AgentTransactionRow> & { reports?: AgentTransactionReportsData }
>;

type AgentTransactionTableProps = {
  apiUrl?: string;
  queryKey?: string;
  includeAgentFilter?: boolean;
  showAgentColumn?: boolean;
  hideCreateAction?: boolean;
};

const AgentTransactionTable: FC<AgentTransactionTableProps> = ({
  apiUrl = "agent-transactions",
  queryKey = "agent-transactions",
  includeAgentFilter = true,
  showAgentColumn = true,
  hideCreateAction = false,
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
    useApiQuery<AgentTransactionListResponse>({
      queryKey: [queryKey],
      url: apiUrl,
      params,
    });

  const transactions = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const reports = data?.data?.reports;

  const { isMobile } = useSidebar();
  // One toolbar row, as on the expense list.
  const { title: toolbarTitle, density } = useStatChipsToolbar({
    title: t("agent_transaction.title_plural"),
    total: pagination?.total,
    isMobile,
    fitKey: `${isLoading}|${reports?.total_amount}`,
  });

  const toolbarOptions = useMemo(
    () => ({
      filter: AgentTransactionFilterSchema(includeAgentFilter),
      watchFields: ["created_at"],
    }),
    [includeAgentFilter]
  );

  const columns = useMemo(
    () => getAgentTransactionColumns(() => pagination, showAgentColumn),
    [pagination, showAgentColumn]
  );

  const CreateAction = useMemo(() => {
    if (hideCreateAction || !hasPermission("agent-transactions.create")) {
      return undefined;
    }

    const AddFromAgents = () => (
      <MyButton size="default" variant="default" url="/agents">
        <Plus />
        {t("common.add")}
      </MyButton>
    );

    return AddFromAgents;
  }, [hasPermission, hideCreateAction, t]);

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    center: [
      {
        key: "totals",
        node: (
          <AgentTransactionReports
            reports={reports}
            isLoading={isLoading}
            density={density}
          />
        ),
      },
    ],
    page: "agent_transactions",
    features: {
      columns: true,
      filter: toolbarOptions,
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

export default AgentTransactionTable;
