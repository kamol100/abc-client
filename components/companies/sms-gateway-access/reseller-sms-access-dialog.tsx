"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";
import PrivateSmsGatewaySwitch from "@/components/companies/sms-gateway-access/private-sms-gateway-switch";
import SmsGatewayBadge from "@/components/companies/sms-gateway-access/sms-gateway-badge";
import type { SmsGatewayProvider } from "@/components/sms-sent/sms-gateway-status";

type ResellerSmsAccess = {
  id: string;
  name: string;
  sms_gateway_provider: SmsGatewayProvider | null;
  private_sms_gateway_allowed: boolean;
};

type ResellerSmsAccessResponse = {
  company: { id: string; name: string };
  resellers: ResellerSmsAccess[];
};

type ResellerSmsAccessDialogProps = {
  company: { id: string | number; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** ISPTIK administrator: each reseller of one company gets its own "Own SMS gateway" switch. */
const ResellerSmsAccessDialog: FC<ResellerSmsAccessDialogProps> = ({ company, open, onOpenChange }) => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("companies.edit");
  const queryKey = `company-reseller-sms-access-${company.id}`;
  const { data, isLoading } = useApiQuery<ApiResponse<ResellerSmsAccessResponse>>({
    queryKey: [queryKey],
    url: `companies/${company.id}/sms-gateway-access/resellers`,
    pagination: false,
    enabled: open,
  });
  const resellers = data?.data?.resellers ?? [];

  return (
    <MyDialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="company.sms_gateway_access.resellers_title"
      titleValues={{ name: company.name }}
      description="company.sms_gateway_access.resellers_description"
    >
      <div className="max-h-[60vh] overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3 py-2">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-14 w-full" />
            ))}
          </div>
        ) : resellers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("company.sms_gateway_access.no_resellers")}
          </p>
        ) : (
          <ul className="divide-y">
            {resellers.map((reseller) => (
              <li key={reseller.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <span className="truncate font-medium">{reseller.name}</span>
                  <SmsGatewayBadge provider={reseller.sms_gateway_provider} />
                </div>
                <PrivateSmsGatewaySwitch
                  url={`companies/${company.id}/sms-gateway-access/resellers/${reseller.id}`}
                  name={reseller.name}
                  allowed={reseller.private_sms_gateway_allowed}
                  provider={reseller.sms_gateway_provider}
                  invalidateKeys={`${queryKey},companies`}
                  disabled={!canEdit}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </MyDialog>
  );
};

export default ResellerSmsAccessDialog;
