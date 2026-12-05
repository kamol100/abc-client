"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "../data-table/data-table-column-header";
import { Edit } from "lucide-react";
import RoleForm from "@/components/roles/role-form";
import { RoleRow } from "@/components/roles/role-type";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

/** A role row's actions (⚙ → Row actions on the roles list). No permission checks, as before. */
function RoleRowActions({ role }: { role: RoleRow }) {
    const actions: RowAction[] = [
        {
            key: "edit",
            label: "role.edit_title",
            icon: Edit,
            dialog: (state) => <RoleForm mode="edit" data={role} api="/roles" method="PUT" {...state} />,
        },
        deleteRowAction({
            api_url: `/roles/${role.id}`,
            keys: "roles",
            confirmMessage: "role.delete_confirmation",
            buttonText: "common.confirm_delete",
        }),
    ];

    return <RowActions actions={actions} defaultStyle="icons" className="mr-3" />;
}

export const RoleColumns: ColumnDef<RoleRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="role.name.label" />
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
        cell: ({ row }) => <RoleRowActions role={row.original} />,
    },
];
