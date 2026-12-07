"use client";

import { FC, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import { Switch } from "@/components/ui/switch";
import useApiMutation from "@/hooks/use-api-mutation";
import { cn } from "@/lib/utils";
import type { SmsGatewayProvider } from "@/components/sms-sent/sms-gateway-status";

type PrivateSmsGatewaySwitchProps = {
  /** PUT endpoint of this company or reseller, e.g. companies/{uuid}/sms-gateway-access. */
  url: string;
  /** Company or reseller name, for the confirm text and the switch's accessible name. */
  name: string;
  allowed: boolean;
  provider: SmsGatewayProvider | null | undefined;
  /** Query keys to refresh after a change (comma separated). */
  invalidateKeys: string;
  disabled?: boolean;
};

/**
 * ISPTIK administrator's "Own SMS gateway" switch for one company or reseller. Turning it off
 * for an account that sends through its own gateway asks first: the API moves it to ISPTIK.
 */
const PrivateSmsGatewaySwitch: FC<PrivateSmsGatewaySwitchProps> = ({
  url,
  name,
  allowed,
  provider,
  invalidateKeys,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  // The value this switch saved, shown until the list brings the new value.
  const [saved, setSaved] = useState<{ from: boolean; to: boolean } | null>(null);
  const submitLock = useRef(false);

  const savedApplies = saved !== null && saved.from === allowed;
  if (saved !== null && !savedApplies) {
    setSaved(null);
  }
  const checked = savedApplies ? saved.to : allowed;

  const { mutate, isPending } = useApiMutation<unknown, { allowed: boolean }>({
    url,
    method: "PUT",
    invalidateKeys,
    successMessage: "company.sms_gateway_access.saved",
    onSuccess: () => setSaved({ from: allowed, to: !checked }),
  });

  const request = (next: boolean) => {
    if (submitLock.current || isPending) return;
    submitLock.current = true;
    mutate({ allowed: next }, { onSettled: () => { submitLock.current = false; } });
  };

  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={checked}
        disabled={disabled || isPending}
        aria-label={t("company.sms_gateway_access.switch_label", { name })}
        onCheckedChange={(next) => {
          if (!next && provider === "private") setConfirming(true);
          else request(next);
        }}
      />
      <span className={cn("whitespace-nowrap text-sm", checked ? "text-foreground" : "text-muted-foreground")}>
        {t(checked ? "company.sms_gateway_access.allowed" : "company.sms_gateway_access.not_allowed")}
      </span>
      <MyDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) setConfirming(false);
        }}
        size="sm"
        title="company.sms_gateway_access.confirm_off_title"
        showFooter
        cancelText="common.cancel"
        confirmText="company.sms_gateway_access.confirm_off"
        variant="destructive"
        onConfirm={() => {
          request(false);
          setConfirming(false);
        }}
      >
        <p className="text-sm text-muted-foreground">
          {t("company.sms_gateway_access.confirm_off_description", { name })}
        </p>
      </MyDialog>
    </div>
  );
};

export default PrivateSmsGatewaySwitch;
