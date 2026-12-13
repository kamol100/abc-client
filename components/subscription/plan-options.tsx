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
  type PlanSlabStep,
} from "@/components/subscription/my-subscription-type";
import PriceTag from "@/components/subscription/price-tag";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";
import LoadFailed from "@/components/subscription/load-failed";

type Props = {
  /** The subscriber's client count now: the plan prices are for the slab it falls in. */
  clients: number;
  currentPeriod: BillingPeriod;
  paidUntil: string | null;
  canManage: boolean;
  /** No upgrade or change while unpaid; the API refuses them too. */
  inGoodStanding: boolean;
  onInvoice: (invoiceId: string) => void;
};

/** Cards of the same height while loading, so the page does not jump when plans arrive. */
function PlanCardSkeleton() {
  return <div className="h-96 animate-pulse rounded-lg border bg-muted/40" aria-hidden />;
}

/** "0 – 500 clients", "501 – 1,000 clients", "1,001+ clients". */
function SlabRange({ step }: { step: PlanSlabStep }) {
  const { t } = useTranslation();
  const from = step.min_clients.toLocaleString();

  return (
    <span>
      {step.max_clients === null
        ? t("subscription.page.ladder.open", { from })
        : t("subscription.page.ladder.range", { from, to: step.max_clients.toLocaleString() })}
    </span>
  );
}

/** The plan's whole price ladder for the period shown, with the subscriber's own slab marked. */
function SlabLadder({ option, period }: { option: PlanOption; period: BillingPeriod }) {
  const { t } = useTranslation();
  const steps = option.slabs ?? [];

  if (steps.length === 0) return null;

  return (
    <ul className="overflow-hidden rounded-md border text-xs" aria-label={t("subscription.page.ladder.label")}>
      {steps.map((step) => {
        const own = option.slab?.position === step.position;
        const price = step.prices[period];

        return (
          <li
            key={step.position}
            aria-current={own ? "true" : undefined}
            className={cn(
              "flex justify-between gap-3 border-b px-3 py-2 last:border-b-0",
              own ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground",
            )}
          >
            <SlabRange step={step} />
            <span className="font-semibold tabular-nums">
              {price === null || price === undefined ? "—" : `৳${price.toLocaleString()}`}
            </span>
          </li>
        );
      })}
    </ul>
  );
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

  const wide = "w-full";

  return (
    <Card className={cn("flex h-full flex-col gap-3.5 p-4 sm:p-6", option.current && "border-2 border-primary")}>
      <div className="flex items-center gap-2">
        <h3 className="min-w-0 truncate text-lg font-bold">{option.name}</h3>
        {option.current ? (
          <MyBadge type="info" icon={false} variant="soft" size="sm">
            {t("subscription.plans.yours")}
          </MyBadge>
        ) : null}
      </div>

      {/* Two lines kept for the description, so the prices of the cards line up. */}
      <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{option.description ?? ""}</p>

      <PriceTag price={option.prices[period]} size="lg" />

      {option.slabs && option.slabs.length > 0 ? (
        <SlabLadder option={option} period={period} />
      ) : (
        <p className="text-xs text-muted-foreground">
          {option.slab
            ? maxClients === null
              ? t("subscription.plans.slab_open")
              : t("subscription.plans.slab_up_to", { count: maxClients.toLocaleString() })
            : t("subscription.plans.slab_none")}
        </p>
      )}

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

      <div className="flex flex-col gap-2">
        {action === "current" ? (
          <MyButton type="button" variant="secondary" size="default" icon={false} className={wide} title="subscription.page.current_cta" disabled />
        ) : null}
        {action === "upgrade" ? (
          <MyButton
            type="button"
            variant="default"
            size="default"
            icon={false}
            className={wide}
            disabled={!canAct}
            onClick={() => onAction("upgrade")}
          >
            {t("subscription.page.upgrade_to", { plan: option.name })}
          </MyButton>
        ) : null}
        {action === "change" ? (
          <MyButton
            type="button"
            variant="outline"
            size="default"
            icon={false}
            className={wide}
            title="subscription.plans.change"
            disabled={!canAct}
            onClick={() => onAction("change")}
          />
        ) : null}
        {action === "period" ? (
          <MyButton
            type="button"
            variant="outline"
            size="default"
            icon={false}
            className={wide}
            title={`subscription.plans.switch_${period}`}
            disabled={!canAct}
            onClick={() => onAction("period")}
          />
        ) : null}
        {action === "contact" ? (
          <p className="flex h-9 items-center justify-center text-sm text-muted-foreground">{t("subscription.plans.contact")}</p>
        ) : null}
        {option.trial_days > 0 && !trialRunning ? (
          <MyButton type="button" variant="ghost" size="default" icon={false} className={wide} disabled={!canAct} onClick={() => onAction("trial")}>
            {t("subscription.page.try_plan", { plan: option.name, days: option.trial_days })}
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
export default function PlanOptions({ clients, currentPeriod, paidUntil, canManage, inGoodStanding, onInvoice }: Props) {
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
  // "2 months free" is said only when it is true of every plan sold yearly: a year at 10 months' price.
  const yearly = plans.flatMap((plan) => (plan.slabs ?? []).filter((step) => step.prices.year != null));
  const tenMonthYear = yearly.length > 0 && yearly.every((step) => step.prices.month != null && step.prices.year === step.prices.month * 10);

  return (
    <section className="space-y-4" aria-labelledby="plan-options-title">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="plan-options-title" className="scroll-mt-20 text-lg font-semibold">
          {t("subscription.plans.title")}
        </h2>
        <p className="min-w-0 flex-1 basis-60 text-sm text-muted-foreground">
          {canManage
            ? inGoodStanding
              ? t("subscription.page.prices_for", { count: clients, formatted: clients.toLocaleString() })
              : t("subscription.plans.pay_first")
            : t("subscription.plans.admin_only")}
        </p>
        {sellsYearly || currentPeriod === "year" ? (
          <ToggleGroup
            type="single"
            value={period}
            onValueChange={(value) => value && setPeriod(value as BillingPeriod)}
            aria-label={t("subscription.plans.period")}
            className="gap-1 rounded-lg bg-muted p-1"
          >
            {(["month", "year"] as const).map((value) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className={cn(
                  "h-9 rounded-md px-3.5 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground",
                  "data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm",
                )}
              >
                {t(value === "year" && tenMonthYear ? "subscription.page.period_year_free" : `subscription.plans.period_${value}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : null}
      </div>

      {isError ? <LoadFailed message="subscription.plans.load_failed" onRetry={() => refetch()} /> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
