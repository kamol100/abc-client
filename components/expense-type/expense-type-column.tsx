"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Edit } from "lucide-react";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import ExpenseTypeForm from "@/components/expense-type/expense-type-form";
import { ExpenseTypeRow } from "@/components/expense-type/expense-type-type";

/** An expense type row's actions (⚙ → Row actions on the expense types list). No permission checks, as before. */
function ExpenseTypeRowActions({ expenseType }: { expenseType: ExpenseTypeRow }) {
    const actions: RowAction[] = [
        {
            key: "edit",
            label: "expense_type.edit_title",
            icon: Edit,
            dialog: (state) => (
                <ExpenseTypeForm
                    mode="edit"
                    data={{ id: expenseType.id }}
                    api="/expense-types"
                    method="PUT"
                    {...state}
                />
            ),
        },
        deleteRowAction({
            api_url: `/expense-types/${expenseType.id}`,
            keys: "expense-types",
            confirmMessage: "expense_type.delete_confirmation",
            buttonText: "common.confirm_delete",
        }),
    ];

    return <RowActions actions={actions} defaultStyle="icons" className="mr-3" />;
}

export const ExpenseTypeColumns: ColumnDef<ExpenseTypeRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="expense_type.name.label" />
        ),
        cell: ({ row }) => (
            <div className="capitalize">{row.original.name}</div>
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "description",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="expense_type.description.label" />
        ),
        cell: ({ row }) => (
            <div>{row.original.description ?? ""}</div>
        ),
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
        cell: ({ row }) => <ExpenseTypeRowActions expenseType={row.original} />,
    },
];
