"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { Edit, ListChecks } from "lucide-react";
import MyBadge from "@/components/my-badge";
import PlanFeatureMatrix from "@/components/subscription/plan-feature-matrix";
import SubscriptionPlanForm from "@/components/subscription/subscription-plan-form";
import { SubscriptionPlanRow } from "@/components/subscription/subscription-plan-type";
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
    accessorKey: "price",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.price" />,
    cell: ({ row }) => row.original.price,
  },
  {
    accessorKey: "billing_interval",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.interval" />,
    cell: ({ row }) => row.original.billing_interval,
  },
  {
    accessorKey: "min_clients",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.min_clients" />,
    cell: ({ row }) => row.original.min_clients ?? 0,
  },
  {
    accessorKey: "max_clients",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.max_clients" />,
    cell: ({ row }) => row.original.max_clients ?? 0,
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
            is_addon: feature.is_addon === true,
            price: feature.price ?? 0,
            discount_percent: feature.discount_percent ?? 0,
            discount_months: feature.discount_months ?? 0,
            trial_days: feature.trial_days ?? 0,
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
