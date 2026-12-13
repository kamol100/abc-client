"use client";

import { useEffect } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import CheckboxField from "@/components/form/checkbox-field";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { SubscriptionDate } from "@/components/subscription/company-subscription-column";
import type { BillingPeriod, PlanFeature, PlanOption, UpgradeQuote } from "@/components/subscription/my-subscription-type";
import PriceTag from "@/components/subscription/price-tag";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { apiErrorText } from "@/lib/helper/helper";

/** upgrade: now, paying the difference; change: another plan at renewal; period: this plan, another period; trial: try it free. */
export type PlanChangeMode = "upgrade" | "change" | "period" | "trial";

type Props = {
  mode: PlanChangeMode;
  option: PlanOption;
  period: BillingPeriod;
  /** The last paid day; a change at renewal starts the day after. */
  paidUntil: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** An upgrade with something to pay: its invoice (uuid), for the pay dialog. */
  onInvoice: (invoiceId: string) => void;
};

/** Every query and screen the subscriber's plan shows, refreshed after a change. */
const REFRESH_KEYS = "my-subscription,my-subscription-plans,my-subscription-invoices,my-subscription-payable,settings";

const TITLES: Record<PlanChangeMode, string> = {
  upgrade: "subscription.change.upgrade_title",
  change: "subscription.change.change_title",
  period: "subscription.change.period_title",
  trial: "subscription.trial.title",
};

const CONFIRMS: Record<PlanChangeMode, string> = {
  upgrade: "subscription.change.upgrade_confirm",
  change: "subscription.change.change_confirm",
  period: "subscription.change.change_confirm",
  trial: "subscription.trial.confirm",
};

/** The features a move takes away, which the subscriber must acknowledge first. */
function LostFeatures({ features }: { features: PlanFeature[] }) {
  const { t } = useTranslation();

  if (features.length === 0) return null;

  return (
    <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
      <p className="text-sm font-medium text-destructive">{t("subscription.change.loses_title", { count: features.length })}</p>
      <ul className="flex flex-wrap gap-1.5 text-xs">
        {features.map((feature) => (
          <li key={feature.id} className="rounded border border-destructive/30 px-1.5 py-0.5">
            {feature.name}
          </li>
        ))}
      </ul>
      <CheckboxField name="understand" single label={{ labelText: "subscription.change.understand" }} />
    </div>
  );
}

function AmountLine({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className={strong ? "font-medium" : "text-muted-foreground"}>{t(label)}</span>
      <span className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>৳{value.toLocaleString()}</span>
    </div>
  );
}

/**
 * Upgrade now (an invoice for the rest of the paid period, the plan changes once it is paid),
 * change at renewal, or try a plan free. Shown from the plan comparison on the Subscription page.
 */
export default function PlanChangeDialog({ mode, option, period, paidUntil, open, onOpenChange, onInvoice }: Props) {
  const { t } = useTranslation();
  const form = useForm<{ understand: boolean }>({ defaultValues: { understand: false } });
  const understand = useWatch({ control: form.control, name: "understand" });

  useEffect(() => {
    if (open) form.reset({ understand: false });
  }, [form, open]);

  const quote = useApiQuery<ApiResponse<UpgradeQuote>>({
    queryKey: ["my-subscription-plans", "upgrade-preview", option.id],
    url: "my-subscription/upgrade/preview",
    params: { plan_id: option.id },
    pagination: false,
    enabled: open && mode === "upgrade",
    // A refusal (the bill is unpaid, the plan is no upgrade) does not change on a retry.
    retry: false,
  });

  const upgrade = useApiMutation<{ invoice_id: string | null; status: string }, { plan_id: string }>({
    url: "/my-subscription/upgrade",
    method: "POST",
    invalidateKeys: REFRESH_KEYS,
  });
  const schedule = useApiMutation<{ effective_on: string | null }, { plan_id: string; billing_period: BillingPeriod }>({
    url: "/my-subscription/change",
    method: "POST",
    invalidateKeys: REFRESH_KEYS,
    successMessage: "subscription.change.scheduled",
  });
  const trial = useApiMutation<{ ends_at: string }, { plan_id: string }>({
    url: "/my-subscription/trial",
    method: "POST",
    invalidateKeys: REFRESH_KEYS,
    successMessage: "subscription.trial.started",
  });

  const preview = quote.data?.data;
  const loses = mode === "trial" ? [] : mode === "upgrade" ? preview?.loses ?? option.loses : option.loses;
  const acknowledged = loses.length === 0 || understand === true;
  const pending = upgrade.isPending || schedule.isPending || trial.isPending;
  const ready = acknowledged && !pending && (mode !== "upgrade" || !!preview);

  const submit = async () => {
    if (mode === "upgrade") {
      const result = await upgrade.mutateAsync({ plan_id: option.id });
      onOpenChange(false);
      if (result?.invoice_id) {
        onInvoice(result.invoice_id);
      } else {
        toast.success(t("subscription.change.upgraded"));
      }
      return;
    }
    if (mode === "trial") {
      await trial.mutateAsync({ plan_id: option.id });
    } else {
      await schedule.mutateAsync({ plan_id: option.id, billing_period: period });
    }
    onOpenChange(false);
  };

  return (
    <MyDialog
      size="md"
      title={TITLES[mode]}
      titleValues={{ plan: option.name }}
      open={open}
      onOpenChange={onOpenChange}
      preventCloseOnLoading
      loading={pending}
      footer={({ close }) => (
        <>
          <MyButton type="button" variant="outline" icon={false} title="common.cancel" onClick={close} disabled={pending} />
          <MyButton
            type="button"
            action="save"
            title={CONFIRMS[mode]}
            loading={pending}
            disabled={!ready}
            onClick={() => {
              // Errors are shown by the mutation; the dialog stays open.
              submit().catch(() => undefined);
            }}
          />
        </>
      )}
    >
      <FormProvider {...form}>
        <div className="space-y-4">
          <PriceTag price={option.prices[period]} />

          {mode === "upgrade" ? (
            <div className="min-h-[7.5rem] space-y-1.5 rounded-md border bg-muted/40 p-3">
              {preview ? (
                <>
                  <AmountLine label="subscription.change.current_price" value={preview.current} />
                  <AmountLine label="subscription.change.new_price" value={preview.new} />
                  <AmountLine label="subscription.change.charge" value={preview.charge} strong />
                  <p className="pt-1 text-xs text-muted-foreground">
                    {t("subscription.change.charge_hint")}{" "}
                    {preview.paid_until ? <SubscriptionDate value={preview.paid_until} /> : null}
                  </p>
                </>
              ) : (
                <p className={quote.isError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
                  {quote.isError ? apiErrorText(quote.error, t, "subscription.change.preview_failed") : t("common.loading")}
                </p>
              )}
            </div>
          ) : null}

          {mode === "change" || mode === "period" ? (
            <p className="text-sm text-muted-foreground">
              {t("subscription.change.at_renewal")}{" "}
              {paidUntil ? <SubscriptionDate value={paidUntil} /> : null}
            </p>
          ) : null}

          {mode === "trial" ? (
            <div className="space-y-2 text-sm">
              <p>{t("subscription.trial.detail", { days: option.trial_days, plan: option.name })}</p>
              <p className="text-muted-foreground">{t("subscription.trial.once")}</p>
            </div>
          ) : null}

          <LostFeatures features={loses} />
        </div>
      </FormProvider>
    </MyDialog>
  );
}
