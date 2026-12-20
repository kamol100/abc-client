"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePermissions, useProfile } from "@/context/app-provider";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import ResellerPackageForm from "@/components/reseller-packages/reseller-package-form";
import { useResellerPackageColumns } from "@/components/reseller-packages/reseller-package-column";
import { ResellerPackageRow } from "@/components/reseller-packages/reseller-package-type";

const ResellerPackageTable: FC = () => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const { profile } = useProfile();
  // A reseller sells the packages the company gives it and never creates one; the API refuses it too.
  const canCreate = !profile?.reseller && hasPermission("packages.create");
  const columns = useResellerPackageColumns();
  const [filterValue, setFilter] = useState<string | null>(null);

  // type=1 asks the API for reseller packages (is_reseller_package = 1).
  const params = useMemo(() => {
    const queryParams = filterValue
      ? Object.fromEntries(new URLSearchParams(filterValue))
      : {};

    return { ...queryParams, type: 1 };
  }, [filterValue]);

  const { data, isLoading, isFetching, setCurrentPage, error: listError } =
    useApiQuery<PaginatedApiResponse<ResellerPackageRow>>({
      queryKey: ["packages", "reseller"],
      url: "packages",
      params,
    });

  const packages = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const toolbarTitle = pagination?.total
    ? `${t("package.title_plural_reseller")} (${pagination.total})`
    : t("package.title_plural_reseller");

  const FormComponent = () => (
    <ResellerPackageForm mode="create" api="/packages" />
  );

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    page: "reseller_packages",
    features: {
      columns: true,
      add: canCreate ? FormComponent : undefined,
    },
  };

  return (
    <DataTable
      error={listError}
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

export default ResellerPackageTable;
