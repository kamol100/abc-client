"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "../data-table/data-table-column-header";
import { Edit } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import TagForm from "./tag-form";
import { TagRow } from "./tag-type";

export const TagColumns: ColumnDef<TagRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="tag.name.label" />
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
        cell: ({ row }) => <TagRowActions tag={row.original} />,
    },
];

function TagRowActions({ tag }: { tag: TagRow }) {
    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "edit",
                    label: "tag.edit_title",
                    icon: Edit,
                    dialog: (state) => (
                        <TagForm mode="edit" data={{ id: tag.id }} api="/tags" method="PUT" {...state} />
                    ),
                },
                deleteRowAction({
                    api_url: `/tags/${tag.id}`,
                    keys: "tags",
                    confirmMessage: "tag.delete_confirmation",
                    buttonText: "common.confirm_delete",
                }),
            ]}
        />
    );
}
