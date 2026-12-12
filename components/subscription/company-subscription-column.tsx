"use client";

import { ColumnDef } from "@tanstack/react-table";
import { format, isValid, parse } from "date-fns";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { BadgePercent, Edit, FilePlus2, ListChecks, Puzzle, Tag, X } from "lucide-react";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import CompanySubscriptionForm from "@/components/subscription/company-subscription-form";
import { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import PlanFeatureMatrix from "@/components/subscription/plan-feature-matrix";
import SubscriptionAcceptPriceDialog from "@/components/subscription/subscription-accept-price-dialog";
import SubscriptionAddonsAdmin from "@/components/subscription/subscription-addons-admin";
import SubscriptionDiscountDialog from "@/components/subscription/subscription-discount-dialog";
import SubscriptionInvoiceDialog from "@/components/subscription/subscription-invoice-dialog";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import { ApiResponse } from "@/hooks/use-api-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

const STATUS_BADGE: Record<string, MyBadgeType> = {
  active: "success",
  trialing: "info",
  past_due: "warning",
  canceled: "decline",
  expired: "error",
};

export function SubscriptionDate({ value }: { value?: string | null }) {
  if (!value) {
    return <span className="text-muted-foreground">-</span>;
  }

  const parsed = parse(value.slice(0, 10), "yyyy-MM-dd", new Date());
  if (!isValid(parsed)) {
    return <span>{value}</span>;
  }

  return <span>{format(parsed, "dd MMM yyyy")}</span>;
}

export function SubscriptionStatus({ status }: { status: string }) {
  const { t } = useTranslation();

  return (
    <MyBadge type={STATUS_BADGE[status] ?? "info"} variant="soft">
      {t(`subscription.status_value.${status}`)}
    </MyBadge>
  );
}

export function PlanWithAddons({ row }: { row: CompanySubscriptionRow }) {
  const { t } = useTranslation();
  const addons = (row.addons ?? []).filter((addon) => addon.status === "active");

  return (
    <span className="flex flex-col">
      <span>{row.plan?.name ?? "-"}</span>
      {addons.length > 0 ? (
        <span className="text-xs text-muted-foreground">
          {t("subscription.company.addon_count", { count: addons.length })}
        </span>
      ) : null}
    </span>
  );
}

/** Sold at an older price than today's list price: the platform may move it to today's. */
export function hasOlderPrice(row: CompanySubscriptionRow): boolean {
  return row.locked_price !== null && row.locked_price !== undefined
    && row.list_price !== null && row.list_price !== undefined
    && row.locked_price !== row.list_price;
}

/** What the subscription pays a period now, its discount, and an older locked price. */
export function SubscriptionPriceCell({ row }: { row: CompanySubscriptionRow }) {
  const { t } = useTranslation();
  const price = row.price;

  if (!price) {
    return <span className="text-muted-foreground">-</span>;
  }

  return (
    <span className="flex flex-col">
      <span className="tabular-nums">
        ৳{price.total.toLocaleString()} / {t(`subscription.period.${price.period}`)}
      </span>
      {price.discount > 0 ? (
        <span className="text-xs text-muted-foreground">
          {t("subscription.price.discounted", { amount: price.discount.toLocaleString() })}
        </span>
      ) : null}
      {hasOlderPrice(row) ? (
        <span className="text-xs text-warning">
          {t("subscription.price.older", { amount: (row.list_price ?? 0).toLocaleString() })}
        </span>
      ) : null}
    </span>
  );
}

type EditDialog = (state: { open: boolean; onOpenChange: (open: boolean) => void }) => ReactNode;

/**
 * The actions of one subscription, a company's or a reseller's (⚙ → Row actions on both lists):
 * plan features, edit, add-ons, generate invoice, cancel, delete. Each list brings its own edit form.
 */
export function SubscriptionActions({ row, editForm }: { row: CompanySubscriptionRow; editForm: EditDialog }) {
  const { hasPermission } = usePermissions();
  const cancel = useApiMutation<ApiResponse<unknown>>({
    url: `/company-subscriptions/${row.id}/cancel`,
    method: "POST",
    invalidateKeys: "company-subscriptions",
    successMessage: "subscription.company.canceled",
  });
  const planId = row.plan?.id;

  const actions: RowAction[] = [
    {
      // Read-only: shows what the plan gives; no permission, as before.
      key: "features",
      label: "subscription.plan.features",
      icon: ListChecks,
      showLabel: true,
      visible: !!planId,
      dialog: (state) => (
        <PlanFeatureMatrix
          planId={planId ?? ""}
          readOnly
          initial={(row.plan?.features ?? []).flatMap((feature) =>
            feature.expired_mode === "full" || feature.expired_mode === "read_only" || feature.expired_mode === "disabled"
              ? [{ id: feature.id, expired_mode: feature.expired_mode }]
              : []
          )}
          {...state}
        />
      ),
    },
    {
      key: "edit",
      label: "subscription.company.edit",
      icon: Edit,
      permitted: hasPermission("company-subscriptions.edit"),
      dialog: editForm,
    },
    {
      key: "addons",
      label: "subscription.company.addons",
      icon: Puzzle,
      permitted: hasPermission("company-subscriptions.edit"),
      dialog: (state) => <SubscriptionAddonsAdmin row={row} {...state} />,
    },
    {
      key: "discount",
      label: "subscription.discount.action",
      icon: BadgePercent,
      permitted: hasPermission("company-subscriptions.discount"),
      dialog: (state) => <SubscriptionDiscountDialog row={row} {...state} />,
    },
    {
      // Only when it pays an older price than today's list price.
      key: "accept-price",
      label: "subscription.price.accept",
      icon: Tag,
      visible: hasOlderPrice(row),
      permitted: hasPermission("company-subscriptions.edit"),
      dialog: (state) => <SubscriptionAcceptPriceDialog row={row} {...state} />,
    },
    {
      // Bills this month now, after the platform confirms period, amounts and discount.
      // The monthly run skips a month that is already invoiced.
      key: "invoice",
      label: "subscription.company.generate_invoice",
      icon: FilePlus2,
      permitted: hasPermission("company-subscriptions.edit"),
      dialog: (state) => <SubscriptionInvoiceDialog row={row} {...state} />,
    },
    {
      key: "cancel",
      label: "subscription.company.cancel",
      icon: X,
      permitted: hasPermission("company-subscriptions.cancel"),
      loading: cancel.isPending,
      disabled: cancel.isPending,
      onSelect: () => cancel.mutate(),
    },
    deleteRowAction({
      permitted: hasPermission("company-subscriptions.delete"),
      api_url: `/company-subscriptions/${row.id}`,
      keys: "company-subscriptions",
      confirmMessage: "subscription.company.delete_confirm",
      buttonText: "common.confirm_delete",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" />;
}

export const CompanySubscriptionColumns: ColumnDef<CompanySubscriptionRow>[] = [
  {
    id: "company",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.company.company" />,
    cell: ({ row }) => row.original.company?.name ?? "-",
  },
  {
    id: "plan",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.plan.name" />,
    cell: ({ row }) => <PlanWithAddons row={row.original} />,
  },
  {
    accessorKey: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.status" />,
    cell: ({ row }) => <SubscriptionStatus status={row.original.status} />,
  },
  {
    id: "price",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.price.column" />,
    cell: ({ row }) => <SubscriptionPriceCell row={row.original} />,
  },
  {
    accessorKey: "trial_days",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.company.trial_days" />,
    cell: ({ row }) => row.original.trial_days ?? 0,
  },
  {
    accessorKey: "grace_days",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.company.grace_days" />,
    cell: ({ row }) => row.original.grace_days ?? 0,
  },
  {
    accessorKey: "starts_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.starts_at" />,
    cell: ({ row }) => <SubscriptionDate value={row.original.starts_at} />,
  },
  {
    accessorKey: "ends_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.ends_at" />,
    cell: ({ row }) => <SubscriptionDate value={row.original.ends_at} />,
  },
  {
    accessorKey: "canceled_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.canceled_at" />,
    cell: ({ row }) => <SubscriptionDate value={row.original.canceled_at} />,
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} className="flex justify-end mr-3" title="common.actions" />
    ),
    cell: ({ row }) => (
      <SubscriptionActions
        row={row.original}
        editForm={(state) => (
          <CompanySubscriptionForm mode="edit" data={row.original} api="/company-subscriptions" method="PUT" {...state} />
        )}
      />
    ),
  },
];
