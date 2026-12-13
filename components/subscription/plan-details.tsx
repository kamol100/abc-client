"use client";

import { Check, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import MyBadge from "@/components/my-badge";
import {
  lockedFeatures,
  type MyPlansPayload,
  type PlanFeature,
} from "@/components/subscription/my-subscription-type";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";

function FeatureCard({ feature, unlockedBy }: { feature: PlanFeature; unlockedBy?: string }) {
  const { t } = useTranslation();
  const locked = unlockedBy !== undefined;
  const Icon = locked ? Lock : Check;

  return (
    <li className={cn("rounded-lg border px-4 py-3.5", locked && "bg-muted/40")}>
      <div className="flex items-center gap-2">
        <Icon className={cn("size-4 shrink-0", locked ? "text-muted-foreground" : "text-primary")} aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{feature.name}</span>
        <MyBadge type={locked ? "pending" : "success"} icon={false} variant="soft" size="sm">
          {locked ? t("subscription.page.details.in_plan", { plan: unlockedBy }) : t("subscription.page.details.included")}
        </MyBadge>
      </div>
      {feature.description ? <p className="mt-2 pl-6 text-xs leading-relaxed text-muted-foreground">{feature.description}</p> : null}
    </li>
  );
}

/**
 * "What your plan gives you": every feature of the plan, then the features of the plans the
 * subscriber could move to, each naming the plan that unlocks it. The other plans come from the
 * same request the plan cards use, so opening this asks the API for nothing new.
 */
export default function PlanDetails({ planName, features }: { planName: string; features: PlanFeature[] }) {
  const { t } = useTranslation();
  const { data } = useApiQuery<ApiResponse<MyPlansPayload>>({
    queryKey: ["my-subscription-plans"],
    url: "my-subscription/plans",
    pagination: false,
  });
  const locked = lockedFeatures(features, data?.data?.plans ?? []);

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-6" id="plan-details">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold">{t("subscription.page.details.title", { plan: planName })}</h2>
        <p className="text-sm text-muted-foreground">
          {locked.length > 0
            ? t("subscription.page.details.count_locked", { included: features.length, total: features.length + locked.length })
            : t("subscription.page.details.count", { count: features.length })}
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {features.map((feature) => (
          <FeatureCard key={feature.id} feature={feature} />
        ))}
        {locked.map(({ feature, plan }) => (
          <FeatureCard key={feature.id} feature={feature} unlockedBy={plan} />
        ))}
      </ul>
    </Card>
  );
}
