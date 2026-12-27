"use client";

import { FC, useState } from "react";
import { Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { usePermissions, useSetting } from "@/context/app-provider";
import CompanyWalletForm from "@/components/company-wallets/company-wallet-form";
import DisplayCount from "@/components/display-count";
import MyButton from "@/components/my-button";
import { toNumber } from "@/lib/helper/helper";
import PrivateSmsGatewaySwitch from "@/components/companies/sms-gateway-access/private-sms-gateway-switch";
import SmsGatewayBadge from "@/components/companies/sms-gateway-access/sms-gateway-badge";
import type { SmsGatewayProvider } from "@/components/sms-sent/sms-gateway-status";

type ResellerSmsAccess = {
  id: string;
  name: string;
  sms_gateway_provider: SmsGatewayProvider | null;
  private_sms_gateway_allowed: boolean;
  /** The reseller's SMS balance, and the wallet it sits in. */
  wallet_balance?: number | string | null;
  wallet_id?: string | null;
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
  // SMS balance is bought from the platform: only its super admin adds it by hand.
  const roles = useSetting("roles");
  const canTopUp = Array.isArray(roles) && roles.includes("Super Admin");
  const [topUp, setTopUp] = useState<ResellerSmsAccess | null>(null);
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
                  <span className="text-xs text-muted-foreground">
                    {t("wallet.sms_balance.label")}:{" "}
                    <DisplayCount amount={toNumber(reseller.wallet_balance ?? 0)} formatCurrency />
                  </span>
                </div>
                {canTopUp && reseller.wallet_id ? (
                  <MyButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setTopUp(reseller)}
                  >
                    <Wallet aria-hidden />
                    {t("company_wallet.sms_recharge_action")}
                  </MyButton>
                ) : null}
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
      {topUp ? (
        <CompanyWalletForm
          smsOnly
          target={{ name: topUp.name, walletId: topUp.wallet_id, smsBalance: topUp.wallet_balance }}
          queryKey={queryKey}
          open
          onOpenChange={(next) => {
            if (!next) setTopUp(null);
          }}
        />
      ) : null}
    </MyDialog>
  );
};

export default ResellerSmsAccessDialog;
