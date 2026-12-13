"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";
import Card from "@/components/card";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import PlanChangeDialog, { type PlanChangeMode } from "@/components/subscription/plan-change-dialog";
import {
  planAction,
  type BillingPeriod,
  type MyPlansPayload,
  type PlanOption,
} from "@/components/subscription/my-subscription-type";
import PriceTag from "@/components/subscription/price-tag";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";
import LoadFailed from "@/components/subscription/load-failed";

type Props = {
  currentPeriod: BillingPeriod;
  paidUntil: string | null;
  canManage: boolean;
  /** No upgrade or change while unpaid; the API refuses them too. */
  inGoodStanding: boolean;
  onInvoice: (invoiceId: string) => void;
};

/** Cards of the same height while loading, so the page does not jump when plans arrive. */
function PlanCardSkeleton() {
  return <div className="h-72 animate-pulse rounded-lg border bg-muted/40" aria-hidden />;
}

function PlanCard({
  option,
  period,
  currentPeriod,
  canAct,
  trialRunning,
  onAction,
}: {
  option: PlanOption;
  period: BillingPeriod;
  currentPeriod: BillingPeriod;
  canAct: boolean;
  trialRunning: boolean;
  onAction: (mode: PlanChangeMode) => void;
}) {
  const { t } = useTranslation();
  const action = planAction(option, period, currentPeriod);
  const maxClients = option.slab?.max_clients ?? null;

  return (
    <Card className={cn("flex h-full flex-col gap-3 p-4", option.current && "border-primary ring-1 ring-primary")}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold">{option.name}</h3>
        {option.current ? (
          <MyBadge type="success" variant="soft" size="sm">
            {t("subscription.plans.yours")}
          </MyBadge>
        ) : null}
      </div>

      <PriceTag price={option.prices[period]} />
      <p className="text-xs text-muted-foreground">
        {option.slab
          ? maxClients === null
            ? t("subscription.plans.slab_open")
            : t("subscription.plans.slab_up_to", { count: maxClients.toLocaleString() })
          : t("subscription.plans.slab_none")}
      </p>

      {option.description ? <p className="text-sm text-muted-foreground">{option.description}</p> : null}

      <ul className="flex-1 space-y-1.5 text-sm">
        {(option.highlights.length > 0 ? option.highlights : option.features.slice(0, 5).map((feature) => feature.name)).map((line) => (
          <li key={line} className="flex gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span>{line}</span>
          </li>
        ))}
      </ul>

      {option.loses.length > 0 ? (
        <p className="text-xs text-destructive">{t("subscription.plans.loses", { count: option.loses.length })}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {action === "upgrade" ? (
          <MyButton type="button" icon={false} title="subscription.plans.upgrade" disabled={!canAct} onClick={() => onAction("upgrade")} />
        ) : null}
        {action === "change" ? (
          <MyButton
            type="button"
            variant="outline"
            icon={false}
            title="subscription.plans.change"
            disabled={!canAct}
            onClick={() => onAction("change")}
          />
        ) : null}
        {action === "period" ? (
          <MyButton
            type="button"
            variant="outline"
            icon={false}
            title={`subscription.plans.switch_${period}`}
            disabled={!canAct}
            onClick={() => onAction("period")}
          />
        ) : null}
        {action === "contact" ? (
          <span className="text-sm text-muted-foreground">{t("subscription.plans.contact")}</span>
        ) : null}
        {option.trial_days > 0 && !trialRunning ? (
          <MyButton
            type="button"
            variant="ghost"
            icon={false}
            disabled={!canAct}
            onClick={() => onAction("trial")}
          >
            {t("subscription.plans.try", { days: option.trial_days })}
          </MyButton>
        ) : null}
      </div>
    </Card>
  );
}

/**
 * Every plan the subscriber can move to, priced for its own client count, monthly or yearly.
 * Upgrade now, change at renewal, or try a plan once.
 */
export default function PlanOptions({ currentPeriod, paidUntil, canManage, inGoodStanding, onInvoice }: Props) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<BillingPeriod>(currentPeriod);
  const [chosen, setChosen] = useState<{ option: PlanOption; mode: PlanChangeMode } | null>(null);
  const { data, isLoading, isError, refetch } = useApiQuery<ApiResponse<MyPlansPayload>>({
    queryKey: ["my-subscription-plans"],
    url: "my-subscription/plans",
    pagination: false,
  });

  const plans = data?.data?.plans ?? [];
  const trialRunning = !!data?.data?.changes?.trial;
  const sellsYearly = plans.some((plan) => !!plan.prices.year);
  const canAct = canManage && inGoodStanding;

  return (
    <section className="space-y-3" aria-labelledby="plan-options-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="plan-options-title" className="text-base font-semibold">
            {t("subscription.plans.title")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {canManage
              ? inGoodStanding
                ? t("subscription.plans.subtitle")
                : t("subscription.plans.pay_first")
              : t("subscription.plans.admin_only")}
          </p>
        </div>
        {sellsYearly || currentPeriod === "year" ? (
          <ToggleGroup
            type="single"
            value={period}
            onValueChange={(value) => value && setPeriod(value as BillingPeriod)}
            aria-label={t("subscription.plans.period")}
            className="gap-0 rounded-[var(--radius)] border border-input p-0.5"
          >
            {(["month", "year"] as const).map((value) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className={cn("rounded-[var(--radius)] px-3 text-sm", period === value && "bg-primary text-primary-foreground")}
              >
                {t(`subscription.plans.period_${value}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : null}
      </div>

      {isError ? <LoadFailed message="subscription.plans.load_failed" onRetry={() => refetch()} /> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {isLoading
          ? [0, 1, 2].map((index) => <PlanCardSkeleton key={index} />)
          : plans.map((option) => (
              <PlanCard
                key={option.id}
                option={option}
                period={period}
                currentPeriod={currentPeriod}
                canAct={canAct}
                trialRunning={trialRunning}
                onAction={(mode) => setChosen({ option, mode })}
              />
            ))}
      </div>

      {chosen ? (
        <PlanChangeDialog
          mode={chosen.mode}
          option={chosen.option}
          period={period}
          paidUntil={paidUntil}
          open
          onOpenChange={(open) => {
            if (!open) setChosen(null);
          }}
          onInvoice={onInvoice}
        />
      ) : null}
    </section>
  );
}
