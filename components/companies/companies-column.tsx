"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "../data-table/data-table-column-header";
import { CompanyRow } from "./company-type";
import CompanyForm from "./company-form";
import { Edit, Wallet } from "lucide-react";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import CompanyWalletForm from "@/components/company-wallets/company-wallet-form";
import { usePermissions, useSetting } from "@/context/app-provider";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import DisplayCount from "../display-count";

const CompanyActionsCell: FC<{ company: CompanyRow }> = ({ company }) => {
    const { hasPermission } = usePermissions();
    const canEdit = hasPermission("companies.edit");
    const canDelete = hasPermission("companies.delete");
    // The API takes a wallet top-up from a super admin only; no permission opens it.
    const roles = useSetting("roles");
    const canTopUpWallet = Array.isArray(roles) && roles.includes("Super Admin");

    const actions: RowAction[] = [
        {
            key: "edit",
            label: "company.edit_title",
            icon: Edit,
            permitted: canEdit,
            dialog: (state) => <CompanyForm mode="edit" data={{ id: company.id }} api="companies" method="PUT" {...state} />,
        },
        {
            key: "wallet_top_up",
            label: "company_wallet.recharge_action",
            icon: Wallet,
            permitted: canTopUpWallet,
            // The form has nothing to top up without a wallet.
            visible: !!company.wallet?.id,
            dialog: (state) => <CompanyWalletForm company={company} {...state} />,
        },
        deleteRowAction({
            permitted: canDelete,
            api_url: `companies/${company.id}`,
            keys: "companies",
            confirmMessage: "company.delete_confirmation",
            buttonText: "common.confirm_delete",
        }),
    ];

    return <RowActions actions={actions} defaultStyle="icons" className="mr-3" />;
};

export const CompaniesColumns: ColumnDef<CompanyRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.name.label" />
        ),
        cell: ({ row }) => (
            <div className="flex flex-col">
                <span className="font-medium capitalize">{row.original.name}</span>
            </div>
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "domain",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.domain.label" />
        ),
        cell: ({ row }) => <div>{row.original.domain}</div>,
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "subscription_plan",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.subscription_plan.label" />
        ),
        cell: ({ row }) => <div>{row.original.subscription_plan?.name}</div>,
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "client_count",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.clients.label" />
        ),
        cell: ({ row }) => <div>{row.original.client_count ?? 0}</div>,
        enableSorting: false,
    },
    {
        accessorKey: "phone",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.phone.label" />
        ),
        cell: ({ row }) => <div>{row.original.phone ?? ""}</div>,
        enableSorting: false,
    },
    {
        id: "balance",
        accessorFn: (row) => row.wallet?.balance,
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.balance.label" />
        ),
        cell: ({ row }) => {
            const balance = row.original.wallet?.balance ?? 0;
            return (
                <div className="font-semibold">
                    <DisplayCount amount={toNumber(balance)} formatCurrency />
                </div>
            );
        },
        enableSorting: false,
    },
    {
        accessorKey: "status",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.status.label" />
        ),
        cell: ({ row }) => {
            const status = row.original.status ?? "";
            return (
                <div className="capitalize">{status}</div>
            );
        },
        enableSorting: false,
    },
    {
        accessorKey: "email",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="company.email.label" />
        ),
        cell: ({ row }) => <div>{row.original.email ?? ""}</div>,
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
            const company = row.original;
            return <CompanyActionsCell company={company} />;
        },
    },
];
