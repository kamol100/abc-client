"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { SelectInput } from "@/components/controls/select-input";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { ResellerSubscriptionRow } from "@/components/subscription/company-subscription-type";
import { ResellerSubscriptionColumns } from "@/components/subscription/reseller-subscription-column";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";

/**
 * The platform's reseller subscriptions: choose a company, then see each of its resellers with
 * its plan and add-ons. The chosen company stays in the address (?company=…), so a reload or a
 * shared link opens the same list.
 */
export default function ResellerSubscriptionTable() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const companyId = useSearchParams().get("company") ?? "";

  const { data, isLoading, isFetching, error: listError } = useApiQuery<ApiResponse<ResellerSubscriptionRow[]>>({
    // Under "company-subscriptions", so every subscription action refreshes this list too.
    queryKey: ["company-subscriptions", "resellers"],
    url: "company-subscriptions/resellers",
    params: { company_id: companyId },
    pagination: false,
    enabled: companyId !== "",
  });

  const chooseCompany = (value: unknown) => {
    const next = typeof value === "string" ? value : "";
    router.replace(next ? `${pathname}?company=${encodeURIComponent(next)}` : pathname);
  };

  const toolbar: DataTableToolbarConfig = {
    title: t("subscription.reseller.title"),
    page: "reseller_subscriptions",
    start: [
      {
        key: "company",
        mobile: "row",
        node: (
          // Fixed width, so the toolbar does not move while the company list loads.
          <div className="w-64 max-w-full">
            <SelectInput
              id="reseller_subscription_company"
              value={companyId}
              onChange={chooseCompany}
              api="/dropdown-companies"
              optionValueKey="uuid"
              optionLabelKey="name"
              isClearable={false}
              placeholder="subscription.reseller.choose_company"
            />
          </div>
        ),
      },
    ],
  };

  return (
    <DataTable
      error={listError}
      data={companyId ? data?.data ?? [] : []}
      columns={ResellerSubscriptionColumns}
      isLoading={companyId !== "" && isLoading}
      isFetching={isFetching}
      toolbar={toolbar}
      emptyMessage={companyId === "" ? "subscription.reseller.choose_company_hint" : "subscription.reseller.no_resellers"}
    />
  );
}
