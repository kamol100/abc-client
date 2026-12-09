"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "../data-table/data-table-column-header";
import { Edit } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import SubjectForm from "./subject-form";
import { SubjectRow } from "./subject-type";

export const SubjectColumns: ColumnDef<SubjectRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="subject.name.label" />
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
        cell: ({ row }) => <SubjectRowActions subject={row.original} />,
    },
];

function SubjectRowActions({ subject }: { subject: SubjectRow }) {
    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "edit",
                    label: "subject.edit_title",
                    icon: Edit,
                    dialog: (state) => (
                        <SubjectForm mode="edit" data={{ id: subject.id }} api="/subjects" method="PUT" {...state} />
                    ),
                },
                deleteRowAction({
                    api_url: `/subjects/${subject.id}`,
                    keys: "subjects",
                    confirmMessage: "subject.delete_confirmation",
                    buttonText: "common.confirm_delete",
                }),
            ]}
        />
    );
}
