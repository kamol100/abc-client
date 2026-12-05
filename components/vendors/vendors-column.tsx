"use client";

import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "../data-table/data-table-column-header";
import { Edit } from "lucide-react";
import { VendorRow } from "@/components/vendors/vendor-type";
import VendorForm from "@/components/vendors/vendor-form";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

/** A vendor row's actions (⚙ → Row actions on the vendors list). No permission checks, as before. */
function VendorRowActions({ vendor }: { vendor: VendorRow }) {
    const actions: RowAction[] = [
        {
            key: "edit",
            label: "vendor.edit_title",
            icon: Edit,
            dialog: (state) => <VendorForm mode="edit" data={{ id: vendor.id }} api="/vendors" method="PUT" {...state} />,
        },
        deleteRowAction({
            api_url: `/vendors/${vendor.id}`,
            keys: "vendors",
            confirmMessage: "vendor.delete_confirmation",
            buttonText: "common.confirm_delete",
        }),
    ];

    return <RowActions actions={actions} defaultStyle="icons" className="mr-3" />;
}

export const VendorsColumns: ColumnDef<VendorRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="vendor.name.label" />
        ),
        cell: ({ row }) => (
            <div className="capitalize">{row.original.name}</div>
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "phone",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="vendor.phone.label" />
        ),
        cell: ({ row }) => <div>{row.original.phone}</div>,
        enableSorting: false,
    },
    {
        accessorKey: "email",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="vendor.email.label" />
        ),
        cell: ({ row }) => <div>{row.original.email ?? ""}</div>,
        enableSorting: false,
    },
    {
        accessorKey: "address",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="vendor.address.label" />
        ),
        cell: ({ row }) => (
            <div className="max-w-[200px] truncate">{row.original.address ?? ""}</div>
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
        cell: ({ row }) => <VendorRowActions vendor={row.original} />,
    },
];
