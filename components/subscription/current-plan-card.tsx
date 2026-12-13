"use client";

import { Tag } from "lucide-react";
import { useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import Switch from "@/components/form/switch";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import UsageMeter from "@/components/usage-meter";
import { SubscriptionDate } from "@/components/subscription/company-subscription-column";
import {
  discountMonthsLeft,
  type MySubscriptionPayload,
  type NextSlab,
  type PendingPlanChange,
} from "@/components/subscription/my-subscription-type";
import PlanDetails from "@/components/subscription/plan-details";
import PriceTag from "@/components/subscription/price-tag";
import useApiMutation from "@/hooks/use-api-mutation";
import { usagePercent, usageTone } from "@/components/usage-meter";
import { cn } from "@/lib/utils";

const REFRESH_KEYS = "my-subscription,my-subscription-plans,my-subscription-invoices,my-subscription-payable,settings";

type Props = {
  payload: MySubscriptionPayload;
  onPay: (invoiceId: string) => void;
};

/** The id the switch gets from its field name, for the label that names it. */
const AUTO_SWITCH_ID = "switch-auto_next_slab";

/** "Move to the next slab automatically": the subscriber's administrators only. The card around it names it. */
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

const SECTION_LABEL = "text-xs font-medium uppercase tracking-wide text-muted-foreground";

const money = (amount: number) => `৳${amount.toLocaleString()}`;

/** "10% discount until 31 Mar 2027 · 4 months left", and that it follows the subscriber to any slab or plan. */
function DiscountStrip({ payload }: { payload: MySubscriptionPayload }) {
  const { t } = useTranslation();
  const discount = payload.subscription?.discount;
  const price = payload.subscription?.price;

  // Shown only while it takes something off the price now.
  if (!discount || !price || price.discount <= 0) return null;

  const amount = discount.type === "percent" ? `${discount.value}%` : money(discount.value);
  const monthsLeft = discountMonthsLeft(discount.ends_at);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm theme-tone-success">
      <Tag className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 basis-60">
        <strong className="font-semibold">{t("subscription.page.discount.amount", { amount })}</strong>{" "}
        {discount.ends_at ? (
          <>
            {t("subscription.page.discount.until")} <SubscriptionDate value={discount.ends_at} />
            {monthsLeft !== null && monthsLeft > 0 ? ` · ${t("subscription.page.discount.months_left", { count: monthsLeft })}` : null}
          </>
        ) : (
          t("subscription.page.discount.forever")
        )}
      </span>
      <span>{t("subscription.page.discount.stays")}</span>
    </div>
  );
}

/** The line under the usage bar: room left in the slab and what the next client past it does. */
function useSlabSentence(used: number, limit: number | null, next: NextSlab | null, auto: boolean, period: string): string | undefined {
  const { t } = useTranslation();
  if (limit === null) return undefined;

  const left = t("subscription.page.usage.left", { count: Math.max(0, limit - used), formatted: Math.max(0, limit - used).toLocaleString() });
  const client = (limit + 1).toLocaleString();
  if (!next) {
    return `${left} ${t("subscription.page.usage.last_slab", { limit: limit.toLocaleString() })}`;
  }
  if (!auto) {
    return `${left} ${t("subscription.page.usage.refused", { client })}`;
  }

  const values = {
    client,
    slab: next.position,
    price: money(next.price.full),
    period: t(`subscription.period.${period}`),
    total: money(next.price.total),
  };

  return `${left} ${t(next.price.discount > 0 ? "subscription.page.usage.moves_discount" : "subscription.page.usage.moves", values)}`;
}

/**
 * The top of the subscription page: the plan now (price, slab, discount, clients against the
 * slab's limit, any change waiting for payment or renewal) beside the slab setting, and under
 * them what the plan includes when the subscriber opens it.
 */
export default function CurrentPlanCard({ payload, onPay }: Props) {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const summary = payload.summary;
  const subscription = payload.subscription;
  const usage = payload.usage;
  const changes = payload.changes;
  const canManage = payload.can_manage === true;
  const auto = summary?.auto_next_slab !== false;
  const period = summary?.billing_period ?? "month";
  const used = usage?.clients ?? 0;
  const limit = usage?.limit ?? null;
  const sentence = useSlabSentence(used, limit, payload.next_slab ?? null, auto, period);

  if (!summary) return null;

  const slab = summary.slab;
  const running = summary.state === "active" || summary.state === "trialing";
  const tone = usageTone(usagePercent(used, limit));

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col gap-4 p-4 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className={SECTION_LABEL}>{t("subscription.page.current_plan")}</span>
            <MyBadge type={summary.state === "expired" ? "error" : summary.state === "grace" ? "warning" : "success"} icon={false} variant="soft" size="sm">
              {t(`subscription.state.${summary.state}`, { defaultValue: summary.state })}
            </MyBadge>
            <span className="ml-auto text-sm text-muted-foreground">
              {t(running ? "subscription.page.renews" : "subscription.ends_at")} <SubscriptionDate value={summary.ends_at} /> ·{" "}
              {t(`subscription.interval.${period}`)}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-2xl font-bold">{summary.plan_name}</h2>
            {slab ? (
              <span className="text-sm text-muted-foreground">
                {slab.max_clients === null
                  ? t("subscription.page.slab_open", { slab: slab.position })
                  : t("subscription.page.slab_up_to", { slab: slab.position, count: slab.max_clients.toLocaleString() })}
              </span>
            ) : null}
            {/* An older API sends no price: nothing is shown, not "not sold". */}
            {subscription?.price ? <PriceTag price={subscription.price} size="lg" className="ml-auto items-end text-right" /> : null}
          </div>

          <DiscountStrip payload={payload} />

          {changes?.upgrade ? <PendingNotice kind="upgrade" change={changes.upgrade} canManage={canManage} onPay={onPay} /> : null}
          {changes?.scheduled ? <PendingNotice kind="scheduled" change={changes.scheduled} canManage={canManage} onPay={onPay} /> : null}
          {changes?.trial ? (
            <div className="rounded-md border border-info/30 bg-info/5 px-3 py-2 text-sm">
              {t("subscription.trial.running", { plan: changes.trial.plan.name ?? "" })}{" "}
              <SubscriptionDate value={changes.trial.ends_at} />
            </div>
          ) : null}

          <UsageMeter
            label="subscription.usage.clients"
            used={used}
            limit={limit}
            hint={sentence}
            className={cn(tone === "warning" && "[&_p]:text-foreground")}
          />

          <div className="flex flex-wrap gap-2.5">
            <MyButton
              type="button"
              variant="outline"
              size="default"
              icon={false}
              aria-expanded={detailsOpen}
              aria-controls="plan-details"
              title={detailsOpen ? "subscription.page.details.hide" : "subscription.page.details.view"}
              onClick={() => setDetailsOpen((open) => !open)}
            />
            <MyButton
              type="button"
              variant="default"
              size="default"
              icon={false}
              title="subscription.page.change_plan"
              onClick={() => document.getElementById("plan-options-title")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            />
          </div>
        </Card>

        <Card className="flex flex-col gap-3.5 p-4 sm:p-6">
          <span className={SECTION_LABEL}>{t("subscription.page.slab_setting")}</span>
          <div className="flex items-start gap-3.5">
            <div className="min-w-0 flex-1">
              <label htmlFor={AUTO_SWITCH_ID} className="text-sm font-semibold">
                {t("subscription.usage.auto")}
              </label>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t(auto ? "subscription.page.auto_on" : "subscription.page.auto_off")}
              </p>
            </div>
            <AutoNextSlabSwitch enabled={auto} canManage={canManage} />
          </div>
          <p className="mt-auto border-t pt-3 text-xs text-muted-foreground">{t("subscription.page.auto_note")}</p>
        </Card>
      </div>

      {detailsOpen ? <PlanDetails planName={summary.plan_name} features={payload.features} /> : null}
    </div>
  );
}
