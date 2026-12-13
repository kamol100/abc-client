"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import { VisibleFormField } from "@/components/form-builder/layout/visible-field";
import type { FieldArrayRenderProps, FormFieldConfig } from "@/components/form-builder/types";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import PlanFeatureMatrix from "@/components/subscription/plan-feature-matrix";
import PlanSlabRows from "@/components/subscription/subscription-plan-slabs";
import type { SubscriptionPlanRow } from "@/components/subscription/subscription-plan-type";
import { usePermissions } from "@/context/app-provider";

type PlanFeature = NonNullable<SubscriptionPlanRow["features"]>[number];
type ExpiredMode = "full" | "read_only" | "disabled";

const isExpiredMode = (value: string): value is ExpiredMode =>
  value === "full" || value === "read_only" || value === "disabled";

/** One card of the editor: a heading with a line of explanation beside it, then the content. */
function PlanSection({ title, intro, children }: { title?: string; intro?: string; children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <Card className="flex flex-col gap-4 p-4 shadow-none sm:p-5">
      {title ? (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-lg font-semibold">{t(title)}</h3>
          {intro ? <p className="min-w-0 flex-1 basis-72 text-sm text-muted-foreground">{t(intro)}</p> : null}
        </div>
      ) : null}
      {children}
    </Card>
  );
}

const LIMIT_COLUMNS = "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem] items-center gap-x-3";

const OTHER_LIMITS = [
  { name: "limit_staff", label: "subscription.plan.editor.limits.staff" },
  { name: "limit_routers", label: "subscription.plan.editor.limits.routers" },
  { name: "limit_olts", label: "subscription.plan.editor.limits.olts" },
] as const;

/** Every limit a plan can carry in one list. Only clients are enforced today. */
function PlanLimitTable({ field }: { field: (name: string) => ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[30rem] overflow-hidden rounded-lg border text-sm">
        <div className={`${LIMIT_COLUMNS} border-b bg-muted/50 px-3 py-2.5 font-medium text-muted-foreground`}>
          <span>{t("subscription.plan.editor.limits.limit")}</span>
          <span>{t("subscription.plan.editor.limits.value")}</span>
          <span>{t("subscription.plan.editor.limits.enforced")}</span>
        </div>
        <div className={`${LIMIT_COLUMNS} border-b px-3 py-2`}>
          <span className="font-medium">{t("subscription.plan.editor.limits.clients")}</span>
          <span className="flex h-9 items-center text-muted-foreground">{t("subscription.plan.editor.limits.from_slabs")}</span>
          <span>
            <MyBadge type="success" variant="soft" size="sm">
              {t("subscription.plan.editor.limits.yes")}
            </MyBadge>
          </span>
        </div>
        {OTHER_LIMITS.map((limit) => (
          <div key={limit.name} className={`${LIMIT_COLUMNS} border-b px-3 py-2 last:border-b-0`}>
            <label htmlFor={limit.name} className="font-medium">
              {t(limit.label)}
            </label>
            {field(limit.name)}
            <span className="text-muted-foreground">{t("subscription.plan.editor.limits.later")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * What the plan includes. Features are changed in the plan's feature screen, which shows what
 * a removal does to current customers before it is saved, so the editor only lists them and
 * opens that screen.
 */
function PlanFeatureList({ planId, features }: { planId?: string; features: PlanFeature[] }) {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const [open, setOpen] = useState(false);
  const canManage = planId !== undefined && hasPermission("subscription-plans.features");

  if (planId === undefined) {
    return <p className="text-sm text-muted-foreground">{t("subscription.plan.editor.features.after_save")}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {features.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("subscription.plan.editor.features.empty")}</p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <li key={feature.id} className="flex items-start gap-2.5 rounded-md border p-3">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold">{feature.name}</span>
                <span className="text-xs text-muted-foreground">
                  {t(`subscription.mode.${isExpiredMode(feature.expired_mode) ? feature.expired_mode : "full"}`)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {canManage ? (
        <div>
          <MyButton
            type="button"
            action="edit"
            variant="outline"
            size="default"
            onClick={() => setOpen(true)}
            title="subscription.plan.editor.features.manage"
          />
        </div>
      ) : null}
      {open ? (
        <PlanFeatureMatrix
          planId={planId}
          initial={features.flatMap((feature) =>
            isExpiredMode(feature.expired_mode) ? [{ id: feature.id, expired_mode: feature.expired_mode }] : []
          )}
          open={open}
          onOpenChange={setOpen}
        />
      ) : null}
    </div>
  );
}

type Props = {
  fields: FormFieldConfig[];
  /** Draws one field of the form builder. */
  render: (field: FormFieldConfig) => ReactNode;
  /** The saved plan while editing; nothing for a new plan. */
  plan?: Partial<SubscriptionPlanRow> & { id: string };
};

/**
 * The plan editor's layout: the basics, the client slabs with their prices, the other limits,
 * and what the plan includes. The fields come from the form builder; this only places them.
 */
export default function SubscriptionPlanEditor({ fields, render, plan }: Props) {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const byName = useMemo(() => new Map(fields.map((field) => [field.name, field])), [fields]);

  const field = (name: string, hint?: string): ReactNode => {
    const config = byName.get(name);
    if (!config) {
      return null;
    }

    return (
      <VisibleFormField key={name} field={config}>
        {render(config)}
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{t(hint)}</p> : null}
      </VisibleFormField>
    );
  };

  const slabs = byName.get("slabs");

  return (
    <div className="flex flex-col gap-4">
      <PlanSection>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          {field("name")}
          {field("audience")}
          {field("visibility")}
          {field("status")}
          {field("audience_companies")}
          {field("audience_resellers")}
          {field("grace_days")}
          {field("trial_days", "subscription.plan.editor.trial_hint")}
          {field("tax_percent", "subscription.plan.editor.tax_hint")}
          {field("yearly_mode")}
          {field("billing_interval")}
          {field("sort_order")}
          {field("is_default")}
          {field("description")}
        </div>
      </PlanSection>

      <PlanSection title="subscription.plan.editor.slab.title" intro="subscription.plan.editor.slab.intro">
        {slabs?.type === "fieldArray"
          ? render({
              ...slabs,
              render: (rows: FieldArrayRenderProps) => <PlanSlabRows {...rows} controls={field("after_last_slab")} />,
            })
          : null}
        {plan ? (
          <p className="rounded-md border border-warning-foreground/20 bg-warning px-3 py-2.5 text-sm text-warning-foreground">
            {t("subscription.plan.editor.price_note")}{" "}
            {hasPermission("company-subscriptions.edit") ? (
              <Link
                href="/subscription-rollout"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2"
              >
                {t("subscription.plan.editor.price_note_link")}
              </Link>
            ) : null}
          </p>
        ) : null}
      </PlanSection>

      <PlanSection title="subscription.plan.editor.limits.title" intro="subscription.plan.editor.limits.intro">
        <PlanLimitTable field={field} />
      </PlanSection>

      <PlanSection title="subscription.plan.editor.features.title" intro="subscription.plan.editor.features.intro">
        <PlanFeatureList planId={plan?.id} features={plan?.features ?? []} />
        {field("highlights")}
      </PlanSection>
    </div>
  );
}
