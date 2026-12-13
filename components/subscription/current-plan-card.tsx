"use client";

import { useEffect } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import Switch from "@/components/form/switch";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import UsageMeter from "@/components/usage-meter";
import { SubscriptionDate } from "@/components/subscription/company-subscription-column";
import type { MySubscriptionPayload, PendingPlanChange } from "@/components/subscription/my-subscription-type";
import PriceTag from "@/components/subscription/price-tag";
import useApiMutation from "@/hooks/use-api-mutation";

const REFRESH_KEYS = "my-subscription,my-subscription-plans,my-subscription-invoices,my-subscription-payable,settings";

type Props = {
  payload: MySubscriptionPayload;
  onPay: (invoiceId: string) => void;
};

/** "Move to the next slab automatically": the subscriber's administrators only. */
function AutoNextSlabSwitch({ enabled, canManage }: { enabled: boolean; canManage: boolean }) {
  const form = useForm<{ auto_next_slab: boolean }>({ defaultValues: { auto_next_slab: enabled } });
  const save = useApiMutation<{ auto_next_slab: boolean }, { enabled: boolean }>({
    url: "/my-subscription/auto-next-slab",
    method: "PUT",
    invalidateKeys: REFRESH_KEYS,
    successMessage: "subscription.usage.auto_saved",
    // Refused: the switch goes back to what is saved.
    onError: () => form.setValue("auto_next_slab", enabled),
  });

  useEffect(() => {
    form.setValue("auto_next_slab", enabled);
  }, [enabled, form]);

  return (
    <FormProvider {...form}>
      <Switch
        name="auto_next_slab"
        label={{ labelText: "subscription.usage.auto", tooltip: "subscription.usage.auto_hint" }}
        disabled={!canManage || save.isPending}
        onValueChange={(value) => save.mutate({ enabled: value })}
      />
    </FormProvider>
  );
}

/** A pending upgrade (unpaid), a change at renewal or a running trial, with what can be done. */
function PendingNotice({
  kind,
  change,
  canManage,
  onPay,
}: {
  kind: "upgrade" | "scheduled";
  change: PendingPlanChange;
  canManage: boolean;
  onPay: (invoiceId: string) => void;
}) {
  const { t } = useTranslation();
  const cancel = useApiMutation<unknown>({
    url: kind === "upgrade" ? "/my-subscription/upgrade" : "/my-subscription/change",
    method: "DELETE",
    invalidateKeys: REFRESH_KEYS,
    successMessage: kind === "upgrade" ? "subscription.change.upgrade_withdrawn" : "subscription.change.change_withdrawn",
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
      <span>
        {kind === "upgrade"
          ? t("subscription.change.pending_upgrade", { plan: change.plan.name ?? "" })
          : t("subscription.change.pending_change", {
              plan: change.plan.name ?? "",
              period: t(`subscription.period.${change.billing_period}`),
            })}{" "}
        {kind === "scheduled" && change.effective_on ? <SubscriptionDate value={change.effective_on} /> : null}
      </span>
      {canManage ? (
        <span className="flex gap-2">
          {kind === "upgrade" && change.invoice_id ? (
            <MyButton type="button" size="sm" icon={false} title="subscription.change.pay_upgrade" onClick={() => onPay(change.invoice_id ?? "")} />
          ) : null}
          <MyButton
            type="button"
            size="sm"
            variant="outline"
            icon={false}
            title="subscription.change.withdraw"
            loading={cancel.isPending}
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(undefined)}
          />
        </span>
      ) : null}
    </div>
  );
}

/**
 * The subscriber's plan now: what it pays, its clients against the slab's limit, the automatic
 * move to the next slab, and any change waiting for payment or renewal.
 */
export default function CurrentPlanCard({ payload, onPay }: Props) {
  const { t } = useTranslation();
  const summary = payload.summary;
  const subscription = payload.subscription;
  const usage = payload.usage;
  const changes = payload.changes;
  const canManage = payload.can_manage === true;

  if (!summary) return null;

  const nextHint = summary.auto_next_slab
    ? t("subscription.usage.auto_on_hint")
    : t("subscription.usage.auto_off_hint");

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold">{summary.plan_name}</h1>
            <MyBadge type={summary.state === "expired" ? "error" : summary.state === "grace" ? "warning" : "success"} variant="soft" size="sm">
              {t(`subscription.state.${summary.state}`, { defaultValue: summary.state })}
            </MyBadge>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("subscription.ends_at")}: <SubscriptionDate value={summary.ends_at} />
          </p>
        </div>
        {/* An older API sends no price: nothing is shown, not "not sold". */}
        {subscription?.price ? <PriceTag price={subscription.price} size="lg" className="items-end text-right" /> : null}
      </div>

      {changes?.upgrade ? <PendingNotice kind="upgrade" change={changes.upgrade} canManage={canManage} onPay={onPay} /> : null}
      {changes?.scheduled ? <PendingNotice kind="scheduled" change={changes.scheduled} canManage={canManage} onPay={onPay} /> : null}
      {changes?.trial ? (
        <div className="rounded-md border border-info/30 bg-info/5 px-3 py-2 text-sm">
          {t("subscription.trial.running", { plan: changes.trial.plan.name ?? "" })}{" "}
          <SubscriptionDate value={changes.trial.ends_at} />
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
        <UsageMeter
          label="subscription.usage.clients"
          used={usage?.clients ?? 0}
          limit={usage?.limit ?? null}
          hint={usage?.limit ? nextHint : undefined}
        />
        <AutoNextSlabSwitch enabled={summary.auto_next_slab !== false} canManage={canManage} />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-medium">{t("subscription.features")}</h2>
        <ul className="flex flex-wrap gap-2">
          {payload.features.map((feature) => (
            <li key={feature.id}>
              <MyBadge type="success" variant="soft" size="sm">
                {feature.name}
              </MyBadge>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
