"use client";

import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Edit, Minus, Plus } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import ProductForm from "@/components/products/product-form";
import { ProductRow } from "@/components/products/product-type";
import { cellIndex } from "@/lib/helper/helper";

export function useProductColumns(pagination?: Pagination): ColumnDef<ProductRow>[] {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();

    return [
        {
            accessorKey: "product_code",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.product_code.label" />
            ),
            cell: ({ row }) => (
                <span className="font-medium text-sm">{row.original.product_code ?? "—"}</span>
            ),
            enableSorting: false,
            enableHiding: false,
        },
        {
            accessorKey: "name",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.name.label" />
            ),
            cell: ({ row }) => (
                <div className="capitalize">{row.original.name}</div>
            ),
            enableSorting: false,
            enableHiding: false,
        },
        {
            accessorKey: "vat",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.vat.label" />
            ),
            cell: ({ row }) => (
                <div>{Number(row.original.vat ?? 0)}%</div>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "has_serial",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.has_serial.label" />
            ),
            cell: ({ row }) => (
                <div>
                    {Number(row.original.has_serial ?? 0) === 1
                        ? t("common.yes")
                        : t("common.no")}
                </div>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "category.name",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.product_category.label" />
            ),
            cell: ({ row }) => (
                <div>{row.original.category?.name ?? "-"}</div>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "unitType.name",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.unit_type.label" />
            ),
            cell: ({ row }) => (
                <div>{row.original.unitType?.name ?? "-"}</div>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "stock_in_quantity",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.stock_in.label" />
            ),
            cell: ({ row }) => {
                const quantity = Number(row.original.stock_in_quantity ?? 0);
                return hasPermission("products-in.access") ? (
                    <Link
                        href={`/products/in/${row.original.id}`}
                        className="text-primary hover:underline"
                    >
                        {quantity}
                    </Link>
                ) : <span>{quantity}</span>;
            },
            enableSorting: false,
        },
        {
            accessorKey: "stock_out_quantity",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.stock_out.label" />
            ),
            cell: ({ row }) => {
                const quantity = Number(row.original.stock_out_quantity ?? 0);
                return hasPermission("products-out.access") ? (
                    <Link
                        href={`/products/out/${row.original.id}`}
                        className="text-primary hover:underline"
                    >
                        {quantity}
                    </Link>
                ) : <span>{quantity}</span>;
            },
            enableSorting: false,
        },
        {
            accessorKey: "stock_in_remaining",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="product.remaining.label" />
            ),
            cell: ({ row }) => (
                <div>{Number(row.original.stock_in_remaining ?? 0)}</div>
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
                const product = row.original;
                const inUrl = product.product_id
                    ? `/products/in?product_id=${product.product_id}`
                    : "/products/in";
                const outUrl = product.product_id
                    ? `/products/out?product_id=${product.product_id}`
                    : "/products/out";

                return (
                    <RowActions
                        defaultStyle="icons"
                        className="mr-3"
                        empty={null}
                        actions={[
                            {
                                key: "edit",
                                label: "product.edit_title",
                                icon: Edit,
                                permitted: hasPermission("products.edit"),
                                dialog: (state) => (
                                    <ProductForm
                                        mode="edit"
                                        data={{ id: product.id }}
                                        api="/products"
                                        method="PUT"
                                        {...state}
                                    />
                                ),
                            },
                            {
                                key: "product_in",
                                label: "product_in.title",
                                icon: Plus,
                                permitted: hasPermission("products-in.create"),
                                href: inUrl,
                            },
                            {
                                key: "product_out",
                                label: "product_out.title",
                                icon: Minus,
                                permitted: hasPermission("products-out.create"),
                                href: outUrl,
                            },
                            deleteRowAction({
                                permitted: hasPermission("products.delete"),
                                visible: Number(product.stock_in_quantity ?? 0) === 0,
                                api_url: `/products/${product.id}`,
                                keys: "products",
                                confirmMessage: "product.delete_confirmation",
                                buttonText: "common.confirm_delete",
                            }),
                        ]}
                    />
                );
            },
        },
    ];
}
