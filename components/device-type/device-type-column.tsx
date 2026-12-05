"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Edit } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import DeviceTypeForm from "@/components/device-type/device-type-form";
import type { DeviceTypeRow } from "@/components/device-type/device-type-type";

export const DeviceTypeColumns: ColumnDef<DeviceTypeRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="device_type.name.label"
      />
    ),
    cell: ({ row }) => (
      <div className="font-medium">{row.original.name}</div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "note",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="device_type.note.label"
      />
    ),
    cell: ({ row }) => {
      const note = row.original.note;
      return (
        <div
          className="max-w-xs truncate text-muted-foreground"
          title={note ?? undefined}
        >
          {note ?? "—"}
        </div>
      );
    },
    enableSorting: false,
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        className="flex justify-end capitalize mr-3"
        title="common.actions"
      />
    ),
    cell: ({ row }) => {
      const deviceType = row.original;
      const canDelete =
        deviceType.deletable === undefined || deviceType.deletable === 1;
      return (
        <RowActions
          defaultStyle="icons"
          className="mr-3"
          actions={[
            {
              key: "edit",
              label: "device_type.edit_title",
              icon: Edit,
              dialog: (state) => (
                <DeviceTypeForm mode="edit" data={{ id: deviceType.id }} api="/device-types" method="PUT" {...state} />
              ),
            },
            deleteRowAction({
              visible: canDelete,
              api_url: `/device-types/${deviceType.id}`,
              keys: "device-types",
              confirmMessage: "device_type.delete_confirmation",
              buttonText: "common.confirm_delete",
            }),
          ]}
        />
      );
    },
  },
];
