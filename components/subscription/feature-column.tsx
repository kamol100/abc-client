"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { Edit, Lock } from "lucide-react";
import FeatureForm from "@/components/subscription/feature-form";
import FeaturePermissionEditor from "@/components/subscription/feature-permission-editor";
import { FeatureRow } from "@/components/subscription/feature-type";
import { usePermissions } from "@/context/app-provider";

export const FeatureColumns: ColumnDef<FeatureRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.feature.name" />,
    cell: ({ row }) => row.original.name,
  },
  {
    accessorKey: "key",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.feature.key" />,
    cell: ({ row }) => row.original.key,
  },
  {
    accessorKey: "permissions_count",
    header: ({ column }) => <DataTableColumnHeader column={column} title="subscription.feature.permissions" />,
    cell: ({ row }) => row.original.permissions_count ?? 0,
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} className="flex justify-end mr-3" title="common.actions" />
    ),
    cell: ({ row }) => <FeatureActions feature={row.original} />,
  },
];

/** A feature row's actions (⚙ → Row actions on the subscription features list). */
function FeatureActions({ feature }: { feature: FeatureRow }) {
  const { hasPermission } = usePermissions();

  const actions: RowAction[] = [
    {
      key: "permissions",
      label: "subscription.feature.permissions",
      icon: Lock,
      showLabel: true,
      permitted: hasPermission("features.permissions"),
      dialog: (state) => <FeaturePermissionEditor featureId={feature.id} {...state} />,
    },
    {
      key: "edit",
      label: "subscription.feature.edit",
      icon: Edit,
      permitted: hasPermission("features.edit"),
      dialog: (state) => <FeatureForm mode="edit" data={feature} api="/features" method="PUT" {...state} />,
    },
    deleteRowAction({
      permitted: hasPermission("features.delete"),
      api_url: `/features/${feature.id}`,
      keys: "features",
      confirmMessage: "subscription.feature.delete_confirm",
      buttonText: "common.confirm_delete",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" />;
}
