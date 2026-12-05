"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "../data-table/data-table-column-header";
import { Edit } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import UnitTypeForm from "./unit-type-form";
import { UnitTypeRow } from "./unit-type-type";

export const UnitTypeColumns: ColumnDef<UnitTypeRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="unit_type.name.label" />
        ),
        cell: ({ row }) => (
            <div className="capitalize">{row.original.name}</div>
        ),
        enableSorting: false,
        enableHiding: false,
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
        cell: ({ row }) => <UnitTypeRowActions unitType={row.original} />,
    },
];

function UnitTypeRowActions({ unitType }: { unitType: UnitTypeRow }) {
    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "edit",
                    label: "unit_type.edit_title",
                    icon: Edit,
                    dialog: (state) => (
                        <UnitTypeForm mode="edit" data={{ id: unitType.id }} api="/unit-types" method="PUT" {...state} />
                    ),
                },
                deleteRowAction({
                    visible: unitType.deletable === 1,
                    api_url: `/unit-types/${unitType.id}`,
                    keys: "unit-types",
                    confirmMessage: "unit_type.delete_confirmation",
                    buttonText: "common.confirm_delete",
                }),
            ]}
        />
    );
}
