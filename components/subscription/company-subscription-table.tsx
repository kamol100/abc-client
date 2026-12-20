"use client";

import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { CompanySubscriptionColumns } from "@/components/subscription/company-subscription-column";
import CompanySubscriptionForm from "@/components/subscription/company-subscription-form";
import SubscriptionGuide from "@/components/subscription/subscription-guide";
import { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { useTranslation } from "react-i18next";

export default function CompanySubscriptionTable() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<PaginatedApiResponse<CompanySubscriptionRow>>({
    queryKey: ["company-subscriptions"],
    url: "company-subscriptions",
    // Resellers have their own page.
    params: { subscriber: "company" },
  });

  const toolbar: DataTableToolbarConfig = {
    title: t("subscription.company.title"),
    page: "company_subscriptions",
    // Right before the ⚙ settings button: how subscriptions work, in plain text.
    end: [{ key: "guide", node: <SubscriptionGuide />, inFilterRow: false }],
    features: {
      add: hasPermission("company-subscriptions.create") ? CompanySubscriptionForm : undefined,
    },
  };

  return (
    <DataTable
      error={listError}
      data={data?.data?.data ?? []}
      columns={CompanySubscriptionColumns}
      pagination={data?.data?.pagination}
      setCurrentPage={setCurrentPage}
      isLoading={isLoading}
      isFetching={isFetching}
      toolbar={toolbar}
    />
  );
}
