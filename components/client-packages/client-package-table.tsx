"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import ClientPackageForm from "@/components/client-packages/client-package-form";
import { useClientPackageColumns } from "@/components/client-packages/client-package-column";
import { ClientPackageRow } from "@/components/client-packages/client-package-type";

const ClientPackageTable: FC = () => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const columns = useClientPackageColumns();
  const [filterValue, setFilter] = useState<string | null>(null);

  const params = useMemo(() => {
    const queryParams = filterValue
      ? Object.fromEntries(new URLSearchParams(filterValue))
      : {};

    return Object.keys(queryParams).length > 0 ? queryParams : undefined;
  }, [filterValue]);

  const { data, isLoading, isFetching, setCurrentPage } =
    useApiQuery<PaginatedApiResponse<ClientPackageRow>>({
      queryKey: ["packages", "client"],
      url: "packages",
      params,
    });

  const packages = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const toolbarTitle = pagination?.total
    ? `${t("package.title_plural_client")} (${pagination.total})`
    : t("package.title_plural_client");

  const FormComponent = () => (
    <ClientPackageForm mode="create" api="/packages" />
  );

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    features: {
      columns: true,
      add: hasPermission("packages.create") ? FormComponent : undefined,
    },
  };

  return (
    <DataTable
      data={packages}
      setFilter={setFilter}
      columns={columns}
      toolbar={toolbar}
      pagination={pagination}
      setCurrentPage={setCurrentPage}
      isLoading={isLoading}
      isFetching={isFetching}
      queryKey="packages"
    />
  );
};

export default ClientPackageTable;
