"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Edit } from "lucide-react";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { ZoneRow } from "@/components/zones/zone-type";
import ZoneForm from "@/components/zones/zone-form";

export const ZonesColumns: ColumnDef<ZoneRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="zone.name.label" />
        ),
        cell: ({ row }) => (
            <div className="capitalize">{row.original.name}</div>
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "subZone",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="zone.sub_zones.label" />
        ),
        cell: ({ row }) => {
            const subZones = row.original.subZone;
            return (
                <div className="max-w-[300px] truncate">
                    {subZones?.map((s) => s.name).join(", ") ?? ""}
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
            const zone = row.original;
            return (
                <RowActions
                    defaultStyle="icons"
                    className="mr-3"
                    actions={[
                        {
                            key: "edit",
                            label: "zone.edit_title",
                            icon: Edit,
                            dialog: (state) => (
                                <ZoneForm mode="edit" data={{ id: zone.id }} api="/zones" method="PUT" {...state} />
                            ),
                        },
                        deleteRowAction({
                            api_url: `/zones/${zone.id}`,
                            keys: "zones",
                            confirmMessage: "zone.delete_confirmation",
                            buttonText: "common.confirm_delete",
                        }),
                    ]}
                />
            );
        },
    },
];
