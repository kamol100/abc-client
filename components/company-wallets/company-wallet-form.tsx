"use client";

import { FC, useMemo, useState } from "react";
import { FieldValues } from "react-hook-form";
import { Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { MyDialog } from "@/components/my-dialog";
import { formatMoney } from "@/lib/helper/helper";
import CompanyWalletFormFieldSchema from "@/components/company-wallets/company-wallet-form-schema";
import {
  CompanyWalletFormInput,
  CompanyWalletFormSchema,
} from "@/components/company-wallets/company-wallet-type";

/** The wallet the platform tops up: a company's own, or a reseller's (SMS balance only). */
export type WalletTopUpTarget = {
  name: string;
  /** The wallet's id as the API gives it; nothing to top up without one. */
  walletId?: string | number | null;
  /** Account balance. Left out where the caller does not know it. */
  balance?: number | string | null;
  smsBalance?: number | string | null;
};

type CompanyWalletFormProps = {
  target: WalletTopUpTarget;
  /**
   * A reseller's wallet: the platform sells it SMS balance only. Its account balance is
   * recharged by its own company.
   */
  smsOnly?: boolean;
  /** Query keys to refresh after the top-up, comma separated. */
  queryKey?: string;
  /** Controlled (e.g. from a row action): no trigger button of its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Platform super admin: money a company (or a reseller, for SMS) paid the platform by hand. */
const CompanyWalletForm: FC<CompanyWalletFormProps> = ({
  target,
  smsOnly = false,
  queryKey = "companies",
  open: controlledOpen,
  onOpenChange,
}) => {
  const { t } = useTranslation();
  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = controlled ? (next: boolean) => onOpenChange?.(next) : setInternalOpen;
  const formSchema = useMemo(() => CompanyWalletFormFieldSchema({ smsOnly }), [smsOnly]);
  const defaultValues = useMemo<Partial<CompanyWalletFormInput>>(
    () => ({
      balance_type: smsOnly ? "sms" : "account",
      recharge_method: "cash",
      balance: 0,
    }),
    [smsOnly]
  );

  const walletId = target.walletId;

  if (!walletId) {
    return null;
  }

  return (
    <MyDialog
      open={open}
      onOpenChange={setOpen}
      size="md"
      title={smsOnly ? "company_wallet.sms_recharge_title" : "company_wallet.recharge_title"}
      trigger={controlled ? undefined : (
        <MyButton
          type="button"
          variant="outline"
          aria-label={t(smsOnly ? "company_wallet.sms_recharge_action" : "company_wallet.recharge_action")}
        >
          <Wallet />
        </MyButton>
      )}
    >
      <div className="space-y-4">
        <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
          <p className="font-medium">{target.name}</p>
          {smsOnly ? null : (
            <p className="text-muted-foreground">
              {t("company_wallet.current_balance")}: ৳
              {formatMoney(target.balance ?? 0)}
            </p>
          )}
          <p className="text-muted-foreground">
            {t("company_wallet.current_sms_balance")}: ৳
            {formatMoney(target.smsBalance ?? 0)}
          </p>
        </div>

        <FormBuilder
          key={open ? "open" : "closed"}
          formSchema={formSchema}
          grids={1}
          api={`wallets/${walletId}`}
          method="PUT"
          mode="create"
          queryKey={queryKey}
          successMessage={smsOnly ? "company_wallet.messages.sms_recharge_successful" : "company_wallet.messages.recharge_successful"}
          schema={CompanyWalletFormSchema}
          data={defaultValues}
          onClose={() => setOpen(false)}
          transformPayload={(values: FieldValues): FieldValues => {
            const payload = values as CompanyWalletFormInput;
            // A reseller's wallet takes SMS balance only, whatever the form holds.
            return smsOnly ? { ...payload, balance_type: "sms" } : payload;
          }}
        />
      </div>
    </MyDialog>
  );
};

export default CompanyWalletForm;
