"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import {
  PlanWithAddons,
  SubscriptionActions,
  SubscriptionDate,
  SubscriptionPriceCell,
  SubscriptionStatus,
} from "@/components/subscription/company-subscription-column";
import { ResellerSubscriptionRow } from "@/components/subscription/company-subscription-type";
import ResellerSubscriptionForm from "@/components/subscription/reseller-subscription-form";
import { usePermissions } from "@/context/app-provider";
import { useTranslation } from "react-i18next";

function NoPlan() {
  const { t } = useTranslation();

  return <span className="text-muted-foreground">{t("subscription.reseller.no_plan")}</span>;
}

/** A reseller with a plan gets the usual subscription actions; one without gets "Assign plan". */
function ResellerActions({ row }: { row: ResellerSubscriptionRow }) {
  const { hasPermission } = usePermissions();
  const { reseller, subscription } = row;

  if (subscription) {
    return (
      <SubscriptionActions
        row={subscription}
        editForm={(state) => <ResellerSubscriptionForm reseller={reseller} subscription={subscription} {...state} />}
      />
    );
  }

  return (
    <RowActions
      actions={[
        {
          key: "assign",
          label: "subscription.reseller.assign_plan",
          icon: Plus,
          showLabel: true,
          permitted: hasPermission("company-subscriptions.create"),
          dialog: (state) => <ResellerSubscriptionForm reseller={reseller} {...state} />,
        },
      ]}
      defaultStyle="icons"
    />
  );
}

export const ResellerSubscriptionColumns: ColumnDef<ResellerSubscriptionRow>[] = [
  {
    id: "reseller",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.company.reseller" />,
    cell: ({ row }) => <span className="font-medium">{row.original.reseller.name}</span>,
    enableSorting: false,
  },
  {
    id: "plan",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.reseller.plan" />,
    cell: ({ row }) => (row.original.subscription ? <PlanWithAddons row={row.original.subscription} /> : <NoPlan />),
    enableSorting: false,
  },
  {
    id: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.status" />,
    cell: ({ row }) => (row.original.subscription ? <SubscriptionStatus status={row.original.subscription.status} /> : "-"),
    enableSorting: false,
  },
  {
    id: "price",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.price.column" />,
    cell: ({ row }) => (row.original.subscription ? <SubscriptionPriceCell row={row.original.subscription} /> : "-"),
    enableSorting: false,
  },
  {
    id: "grace_days",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.company.grace_days" />,
    cell: ({ row }) => row.original.subscription?.grace_days ?? "-",
    enableSorting: false,
  },
  {
    id: "starts_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.starts_at" />,
    cell: ({ row }) => <SubscriptionDate value={row.original.subscription?.starts_at} />,
    enableSorting: false,
  },
  {
    id: "ends_at",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.ends_at" />,
    cell: ({ row }) => <SubscriptionDate value={row.original.subscription?.ends_at} />,
    enableSorting: false,
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} className="flex justify-end mr-3" title="common.actions" />
    ),
    cell: ({ row }) => <ResellerActions row={row.original} />,
    enableSorting: false,
  },
];
