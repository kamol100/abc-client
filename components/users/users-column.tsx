"use client";

import { ReferralEnrollmentForm } from "@/components/referrals/referral-seller-form";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import MyBadge from "@/components/my-badge";
import { UserRow } from "@/components/users/user-type";
import UserForm from "@/components/users/user-form";
import { Edit, Plus, ShieldCheck } from "lucide-react";
import { usePermissions } from "@/context/app-provider";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

function UserStatusCell({ status }: { status: 0 | 1 }) {
  const { t } = useTranslation();
  return (
    <MyBadge
      type={status === 1 ? "success" : "decline"}
      title={status === 1 ? t("user.status.active_tooltip") : t("user.status.inactive_tooltip")}
      className="capitalize"
    >
      {status === 1 ? t("common.active") : t("common.inactive")}
    </MyBadge>
  );
}

/**
 * A user row's actions (⚙ → Row actions on the users list). Edit and delete carry
 * no permission check, as before. A user already enrolled as a referral seller
 * shows the disabled "enrolled as …" marker instead of the enroll action.
 */
function UserRowActions({ user }: { user: UserRow }) {
  const { permissions, hasPermission } = usePermissions();
  const canEnroll = hasPermission("platform-referral-sellers.create") && typeof user.id === "string";
  const userUuid = typeof user.id === "string" ? user.id : undefined;

  const actions: RowAction[] = [
    {
      key: "edit",
      label: "user.edit_title",
      icon: Edit,
      dialog: (state) => <UserForm mode="edit" data={{ id: user.id }} api="/users" method="PUT" {...state} />,
    },
    {
      key: "enroll_referral_seller",
      label: "referral.actions.enroll",
      icon: Plus,
      showLabel: true,
      permitted: canEnroll,
      visible: !user.is_referral_seller,
      dialog: (state) => <ReferralEnrollmentForm userUuid={userUuid} {...state} />,
    },
    {
      key: "permissions",
      label: "permission.title_plural",
      icon: ShieldCheck,
      permitted: permissions?.includes("users.edit") === true,
      href: `/permissions/${user.id}?type=user`,
    },
    deleteRowAction({
      api_url: `/users/${user.id}`,
      keys: "users",
      confirmMessage: "user.delete_confirmation",
      buttonText: "common.confirm_delete",
    }),
  ];

  return (
    <RowActions
      actions={actions}
      defaultStyle="icons"
      className="mr-3"
      adornment={canEnroll && user.is_referral_seller ? (
        <ReferralEnrollmentForm userUuid={userUuid} enrolled sellerType={user.referral_seller_type} />
      ) : undefined}
    />
  );
}

export const UsersColumns: ColumnDef<UserRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="user.name.label" />
    ),
    cell: ({ row }) => (
      <div className="w-[150px] capitalize">{row.original.name}</div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "roles",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="user.roles.label" />
    ),
    cell: ({ row }) => {
      const user = row.original;
      return (
        <div className="flex space-x-2">
          <span className="max-w-[500px] truncate capitalize font-medium">
            {user.roles?.map((role) => role.name).join(", ")}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "company",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="user.company.label" />
    ),
    cell: ({ row }) => {
      const user = row.original;
      return (
        <div className="flex space-x-2">
          <span className="max-w-[500px] truncate capitalize font-medium">
            {user.company?.name}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "domain",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="user.domain.label" />
    ),
    cell: ({ row }) => {
      const user = row.original;
      return (
        <div className="flex space-x-2">
          <span className="max-w-[500px] truncate capitalize font-medium">
            {user.domain ?? user.company?.domain ?? ""}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "email",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="user.email.label" />
    ),
    cell: ({ row }) => {
      const user = row.original;
      return (
        <div className="flex line-clamp-1 truncate items-center">
          {user.email}
        </div>
      );
    },
    filterFn: (row, id, value) => {
      return value.includes(row.getValue(id));
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="user.status.label" />
    ),
    cell: ({ row }) => {
      const user = row.original;
      const status = user.status as 0 | 1;
      return (
        <UserStatusCell status={status} />
      );
    },
    filterFn: (row, id, value) => {
      return value.includes(row.getValue(id));
    },
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} className="flex justify-end capitalize mr-3" title="common.actions" />
    ),
    cell: ({ row }) => <UserRowActions user={row.original} />,
  },
];
