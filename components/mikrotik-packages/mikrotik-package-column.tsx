"use client";

import { ColumnDef } from "@tanstack/react-table";
import { usePermissions } from "@/context/app-provider";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Edit } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import MikrotikPackageForm from "@/components/mikrotik-packages/mikrotik-package-form";
import { MikrotikPackageRow } from "@/components/mikrotik-packages/mikrotik-package-type";

export function useMikrotikPackageColumns(): ColumnDef<MikrotikPackageRow>[] {
  const { hasPermission } = usePermissions();

  return [
    {
      id: "sl",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="mikrotik_package.table.sl"
        />
      ),
      cell: ({ row }) => (
        <div className="font-medium">{row.index + 1}</div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "network.name",
      id: "network",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="mikrotik_package.table.network"
        />
      ),
      cell: ({ row }) => (
        <div>{row.original.network?.name ?? "—"}</div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="mikrotik_package.table.name"
        />
      ),
      cell: ({ row }) => (
        <div className="font-medium">{row.original.name}</div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: "actions",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          className="mr-3 flex justify-end capitalize"
          title="common.actions"
        />
      ),
      cell: ({ row }) => {
        const pkg = row.original;
        const deleteUrl = `mikrotik-packages/${pkg.id}${pkg.network_id != null ? `?network_id=${pkg.network_id}` : ""
          }`;

        return (
          <RowActions
            defaultStyle="icons"
            className="mr-3"
            empty={null}
            actions={[
              {
                key: "edit",
                label: "mikrotik_package.edit_title",
                icon: Edit,
                permitted: hasPermission("mikrotik-packages.edit"),
                dialog: (state) => (
                  <MikrotikPackageForm
                    mode="edit"
                    data={{ id: pkg.id, network_id: pkg.network_id, network: pkg.network, name: pkg.name }}
                    api="mikrotik-packages"
                    method="PUT"
                    {...state}
                  />
                ),
              },
              deleteRowAction({
                permitted: hasPermission("mikrotik-packages.delete"),
                api_url: deleteUrl,
                keys: "mikrotik-packages",
                confirmMessage: "mikrotik_package.messages.delete_confirmation",
                buttonText: "common.confirm_delete",
              }),
            ]}
          />
        );
      },
    },
  ];
}
