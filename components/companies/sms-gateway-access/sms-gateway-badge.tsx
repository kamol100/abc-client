"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import type { SmsGatewayProvider } from "@/components/sms-sent/sms-gateway-status";

/** The gateway a company or reseller sends through now: ISPTIK, its own, or none set up yet. */
const SmsGatewayBadge: FC<{ provider: SmsGatewayProvider | null | undefined }> = ({ provider }) => {
  const { t } = useTranslation();

  if (provider === "private") {
    return <Badge variant="outline">{t("company.sms_gateway_access.provider_private")}</Badge>;
  }
  if (provider === "isptik") {
    return <Badge variant="secondary">{t("company.sms_gateway_access.provider_isptik")}</Badge>;
  }

  return (
    <Badge variant="outline" className="font-normal text-muted-foreground">
      {t("company.sms_gateway_access.provider_none")}
    </Badge>
  );
};

export default SmsGatewayBadge;
