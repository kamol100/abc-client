"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Edit } from "lucide-react";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import InvoiceTypeForm from "@/components/invoice-type/invoice-type-form";
import { InvoiceTypeRow } from "@/components/invoice-type/invoice-type-type";
import { usePermissions } from "@/context/app-provider";

type InvoiceTypeRowActionsProps = {
    invoiceType: InvoiceTypeRow;
    canEdit: boolean;
    /** The permission; the row's own deletable flag is checked here. */
    canDelete: boolean;
};

/** An invoice type row's actions (⚙ → Row actions on the invoice types list). */
function InvoiceTypeRowActions({ invoiceType, canEdit, canDelete }: InvoiceTypeRowActionsProps) {
    const actions: RowAction[] = [
        {
            key: "edit",
            label: "invoice_type.edit_title",
            icon: Edit,
            permitted: canEdit,
            dialog: (state) => (
                <InvoiceTypeForm
                    mode="edit"
                    data={{ id: invoiceType.id }}
                    api="/invoice-types"
                    method="PUT"
                    {...state}
                />
            ),
        },
        deleteRowAction({
            api_url: `/invoice-types/${invoiceType.id}`,
            keys: "invoice-types",
            confirmMessage: "invoice_type.delete_confirmation",
            buttonText: "common.confirm_delete",
            permitted: canDelete,
            visible: invoiceType.deletable === 1 || invoiceType.deletable === undefined,
        }),
    ];

    return <RowActions actions={actions} defaultStyle="icons" empty={null} className="mr-3" />;
}

export function useInvoiceTypeColumns(): ColumnDef<InvoiceTypeRow>[] {
    const { hasPermission } = usePermissions();

    return [
        {
            accessorKey: "name",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="invoice_type.name.label" />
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
                <DataTableColumnHeader column={column} title="invoice_type.description.label" />
            ),
            cell: ({ row }) => (
                <div className="max-w-[200px] truncate" title={row.original.description ?? undefined}>
                    {row.original.description ?? "-"}
                </div>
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
            cell: ({ row }) => {
                const invoiceType = row.original;
                const canEdit = hasPermission("invoice-types.edit");
                const canDelete = hasPermission("invoice-types.delete");
                const deletable = invoiceType.deletable === 1 || invoiceType.deletable === undefined;

                if (!canEdit && !(canDelete && deletable)) return null;

                return <InvoiceTypeRowActions invoiceType={invoiceType} canEdit={canEdit} canDelete={canDelete} />;
            },
        },
    ];
}
