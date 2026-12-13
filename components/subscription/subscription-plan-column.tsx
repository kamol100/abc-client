"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { Edit, ListChecks } from "lucide-react";
import MyBadge from "@/components/my-badge";
import PlanFeatureMatrix from "@/components/subscription/plan-feature-matrix";
import SubscriptionPlanForm from "@/components/subscription/subscription-plan-form";
import { slabYearlyPrice, SubscriptionPlanRow } from "@/components/subscription/subscription-plan-type";
import { usePermissions } from "@/context/app-provider";
import { useTranslation } from "react-i18next";

export const SubscriptionPlanColumns: ColumnDef<SubscriptionPlanRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.name" />,
    cell: ({ row }) => row.original.name,
  },
  {
    accessorKey: "audience",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.audience" />,
    cell: ({ row }) => <PlanAudience audience={row.original.audience} isDefault={row.original.is_default} />,
  },
  {
    accessorKey: "visibility",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.visibility.label" />,
    cell: ({ row }) => <PlanVisibility plan={row.original} />,
  },
  {
    accessorKey: "slabs",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.slab.title" />,
    cell: ({ row }) => <PlanSlabSummary plan={row.original} />,
  },
  {
    accessorKey: "trial_days",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.trial_days" />,
    cell: ({ row }) => row.original.trial_days ?? 0,
  },
  {
    accessorKey: "is_active",
    header: ({ column }) => <DataTableColumnHeader column={column} title="common.status" />,
    cell: ({ row }) => <PlanStatus active={row.original.is_active} />,
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} className="flex justify-end mr-3" title="common.actions" />
    ),
    cell: ({ row }) => <PlanActions plan={row.original} />,
  },
];

function PlanAudience({ audience, isDefault }: { audience?: string; isDefault?: boolean }) {
  const { t } = useTranslation();

  return (
    <span className="flex flex-wrap items-center gap-2">
      {t(`subscription.plan.audience_value.${audience === "reseller" ? "reseller" : "company"}`)}
      {isDefault ? (
        <MyBadge type="info" variant="soft" size="sm">
          {t("subscription.plan.default")}
        </MyBadge>
      ) : null}
    </span>
  );
}

function PlanVisibility({ plan }: { plan: SubscriptionPlanRow }) {
  const { t } = useTranslation();
  const isPrivate = plan.visibility === "private";
  const count = plan.audience_subscribers?.length ?? 0;

  return (
    <span className="flex flex-wrap items-center gap-2">
      <MyBadge type={isPrivate ? "warning" : "info"} variant="soft" size="sm">
        {t(`subscription.plan.visibility.${isPrivate ? "private" : "public"}`)}
      </MyBadge>
      {isPrivate ? (
        <span className="text-xs text-muted-foreground">
          {t("subscription.plan.visibility.audience_count", { count })}
        </span>
      ) : null}
    </span>
  );
}

/**
 * "3 slabs · from ৳500/mo · up to 1,000 clients" — the plan's price ladder at a glance. A plan
 * not sold by the month shows its yearly price.
 */
export function PlanSlabSummary({ plan }: { plan: SubscriptionPlanRow }) {
  const { t } = useTranslation();
  const slabs = plan.slabs ?? [];

  if (slabs.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  const monthly = slabs.flatMap((slab) => (slab.monthly_price === null ? [] : [Number(slab.monthly_price) || 0]));
  const yearly = slabs.flatMap((slab) => {
    const price = slabYearlyPrice(slab, plan.yearly_mode);
    return price === null ? [] : [price];
  });
  const byMonth = monthly.length > 0;
  const prices = byMonth ? monthly : yearly;
  const from = prices.length > 0 ? Math.min(...prices) : 0;
  const top = slabs[slabs.length - 1]?.max_clients ?? null;

  return (
    <span className="flex flex-col">
      <span>
        {t(byMonth ? "subscription.plan.slab.summary" : "subscription.plan.slab.summary_yearly", {
          count: slabs.length,
          price: from.toLocaleString(),
        })}
      </span>
      <span className="text-xs text-muted-foreground">
        {top === null
          ? t("subscription.plan.slab.no_limit")
          : t("subscription.plan.slab.up_to", { count: top.toLocaleString() })}
      </span>
    </span>
  );
}

function PlanStatus({ active }: { active?: boolean }) {
  const { t } = useTranslation();
  const isActive = active !== false;

  return (
    <MyBadge type={isActive ? "success" : "error"} variant="soft">
      {t(isActive ? "common.active" : "common.inactive")}
    </MyBadge>
  );
}

/** A plan row's actions (⚙ → Row actions on the subscription plans list). */
function PlanActions({ plan }: { plan: SubscriptionPlanRow }) {
  const { hasPermission } = usePermissions();

  const actions: RowAction[] = [
    {
      key: "features",
      label: "subscription.plan.features",
      icon: ListChecks,
      showLabel: true,
      permitted: hasPermission("subscription-plans.features"),
      dialog: (state) => (
        <PlanFeatureMatrix
          planId={plan.id}
          initial={(plan.features ?? []).map((feature) => ({
            id: feature.id,
            expired_mode: feature.expired_mode as "full" | "read_only" | "disabled",
          }))}
          {...state}
        />
      ),
    },
    {
      key: "edit",
      label: "subscription.plan.edit",
      icon: Edit,
      permitted: hasPermission("subscription-plans.edit"),
      dialog: (state) => <SubscriptionPlanForm mode="edit" data={plan} api="/subscription-plans" method="PUT" {...state} />,
    },
    deleteRowAction({
      permitted: hasPermission("subscription-plans.delete"),
      api_url: `/subscription-plans/${plan.id}`,
      keys: "subscription-plans",
      confirmMessage: "subscription.plan.delete_confirm",
      buttonText: "common.confirm_delete",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" />;
}
