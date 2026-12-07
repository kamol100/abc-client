"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { usePermissions, useProfile, useSubscription } from "@/context/app-provider";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import Card from "@/components/card";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import CompanyProfileForm from "@/components/company-profile/company-profile-form";
import CompanyProfileLogoUpload from "@/components/company-profile/company-profile-logo-upload";
import { CompanyProfileRow } from "@/components/company-profile/company-profile-type";

type CompanyProfileClientProps = {
  companyId?: string;
  resellerId?: string;
  isReseller?: boolean;
};

const CompanyProfileClient: FC<CompanyProfileClientProps> = ({
  companyId,
  resellerId,
  isReseller: resellerRoute = false,
}) => {
  const { t } = useTranslation();
  const { profile } = useProfile();
  // A reseller's staff own the reseller's profile only. Whatever the route says, they never
  // read or change the company's: the company profile URL shows them their own reseller's.
  const ownResellerUuid = profile?.reseller?.uuid;
  const isReseller = resellerRoute || Boolean(ownResellerUuid);
  const { hasPermission } = usePermissions();
  const { subscription } = useSubscription();

  const canAccess = hasPermission("company-settings.access");
  const canEdit = hasPermission("company-settings.edit");

  // Route param takes priority; when absent, use the authenticated profile context.
  const resolvedProfileId = isReseller
    ? (resellerRoute ? resellerId : undefined) ?? ownResellerUuid ?? ""
    : companyId ?? profile?.company?.uuid ?? "";

  const profileEndpoint = isReseller
    ? `reseller/profile/${resolvedProfileId}`
    : `company/profile/${resolvedProfileId}`;

  const {
    data: companyResponse,
    isLoading,
    isError,
    refetch,
  } = useApiQuery<ApiResponse<CompanyProfileRow>>({
    queryKey: [
      "company-profile",
      resolvedProfileId,
      isReseller ? "reseller" : "company",
    ],
    url: profileEndpoint,
    pagination: false,
    enabled: canAccess && Boolean(resolvedProfileId),
  });

  const pageTitle = isReseller
    ? t("reseller_profile.title")
    : t("company_profile.title");
  const noAccessMessage = isReseller
    ? t("reseller_profile.messages.no_access")
    : t("company_profile.messages.no_access");
  const notFoundMessage = isReseller
    ? t("reseller_profile.messages.not_found")
    : t("company_profile.messages.company_not_found");
  const failedToLoadMessage = isReseller
    ? t("reseller_profile.messages.failed_to_load")
    : t("company_profile.messages.failed_to_load");

  if (!canAccess) {
    return (
      <Card className="p-6">
        <p className="text-sm text-destructive">{noAccessMessage}</p>
      </Card>
    );
  }

  if (!resolvedProfileId) {
    return (
      <Card className="p-6">
        <p className="text-sm text-muted-foreground">{notFoundMessage}</p>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card className="p-5 space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-28 w-full" />
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="p-6 space-y-3">
        <p className="text-sm text-destructive">{failedToLoadMessage}</p>
        <MyButton
          type="button"
          action="reset"
          title="company_profile.actions.retry"
          onClick={() => refetch()}
        />
      </Card>
    );
  }

  const company = companyResponse?.data;
  if (!company) {
    return (
      <Card className="p-6 space-y-3">
        <p className="text-sm text-muted-foreground">{notFoundMessage}</p>
        <MyButton
          type="button"
          action="reset"
          title="company_profile.actions.retry"
          onClick={() => refetch()}
        />
      </Card>
    );
  }
  const uploadCompanyId = String(company.id ?? resolvedProfileId);

  const normalizedStatus = String(company.status ?? "").toLowerCase();
  const isActive =
    normalizedStatus === "active" ||
    normalizedStatus === "1" ||
    normalizedStatus === "true";
  const isInactive =
    normalizedStatus === "inactive" ||
    normalizedStatus === "0" ||
    normalizedStatus === "false";

  return (
    <div className="space-y-4 pr-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-lg sm:text-xl font-semibold">
          {pageTitle}
        </h1>
        <div className="flex items-center gap-2">
          {canEdit && (
            <CompanyProfileForm
              companyId={resolvedProfileId}
              isReseller={isReseller}
              company={company}
            />
          )}
          <MyButton
            action="cancel"
            title="company_profile.actions.back_dashboard"
            url="/dashboard"
          />
        </div>
      </div>

      <Card className="p-4 sm:p-5 space-y-5">
        <div className="grid grid-cols-1 gap-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <span className="text-sm font-medium sm:w-40">
              {t("company_profile.status.label")}
            </span>
            <span
              className={`text-sm font-medium ${isActive
                ? "text-green-600"
                : isInactive
                  ? "text-destructive"
                  : "text-muted-foreground"
                }`}
            >
              {isActive
                ? t("common.active")
                : isInactive
                  ? t("common.inactive")
                  : "-"}
            </span>
          </div>

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <span className="text-sm font-medium sm:w-40">
              {t("company_profile.name.label")}
            </span>
            <span className="text-sm">{company.name || "-"}</span>
          </div>

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <span className="text-sm font-medium sm:w-40">
              {t("company_profile.phone.label")}
            </span>
            <span className="text-sm">{company.phone || "-"}</span>
          </div>

          {!isReseller && (
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
              <span className="text-sm font-medium sm:w-40">
                {t("company_profile.support_phone.label")}
              </span>
              <span className="text-sm">{company.support_phone || "-"}</span>
            </div>
          )}

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <span className="text-sm font-medium sm:w-40">
              {t("company_profile.email.label")}
            </span>
            <span className="text-sm">{company.email || "-"}</span>
          </div>

          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <span className="text-sm font-medium sm:w-40">
              {t("company_profile.address.label")}
            </span>
            <span className="text-sm">{company.address || "-"}</span>
          </div>
        </div>

        {canEdit && (
          <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <CompanyProfileLogoUpload
              type="logo"
              companyId={uploadCompanyId}
              scope={isReseller ? "reseller" : "company"}
              value={company.logo}
            />
          </div>
        )}
      </Card>

      {!isReseller && subscription && (
        <Card className="space-y-2 p-4 sm:p-5">
          <h2 className="text-sm font-medium">{t("subscription.title")}</h2>
          <p className="text-sm text-muted-foreground">
            {subscription.plan_name} · {t(`subscription.state.${subscription.state}`, { defaultValue: subscription.state })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("subscription.ends_at")}: {subscription.ends_at ?? "-"}
          </p>
          <MyButton action="edit" icon={false} title="subscription.banner.view" url="/subscription" />
        </Card>
      )}
    </div>
  );
};

export default CompanyProfileClient;
