"use client";

import { useEffect, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { ArrowLeftRight, Edit, Lock, LockOpen, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import { RowActions, type RowAction, type RowDialogState } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { MyDialog } from "@/components/my-dialog";
import { StaffResetPasswordFormFieldSchema } from "@/components/staffs/staff-form-schema";
import {
  STAFF_RESET_PASSWORD_DEFAULTS,
  StaffResetPasswordSchema,
  StaffRow,
} from "@/components/staffs/staff-type";
import useApiMutation from "@/hooks/use-api-mutation";
import { useStartImpersonation } from "@/hooks/use-start-impersonation";
import { usePermissions, useProfile } from "@/context/app-provider";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

const STATUS_BADGE_TYPES: Record<string, MyBadgeType> = {
  active: "success",
  inactive: "decline",
};

const StatusCell = ({ status }: { status: string }) => {
  const { t } = useTranslation();
  const badgeType = STATUS_BADGE_TYPES[status] ?? "decline";
  return (
    <MyBadge type={badgeType} variant="soft">
      <span className="capitalize">{t(`common.${status}`)}</span>
    </MyBadge>
  );
};

function StaffImpersonateDialog({
  staff,
  canStart,
  switching,
  impersonate,
  open,
  onOpenChange,
}: {
  staff: StaffRow;
  canStart: boolean;
  switching: boolean;
  impersonate: ReturnType<typeof useStartImpersonation>["impersonate"];
} & RowDialogState) {
  const { t } = useTranslation();

  const handleConfirm = async (close: () => void) => {
    const started = await impersonate({ id: String(staff.id) }, "staff");
    if (started) {
      close();
    }
  };

  return (
    <MyDialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      loading={switching}
      footer={({ close, loading }) => (
        <>
          <MyButton
            action="cancel"
            variant="outline"
            size="default"
            onClick={close}
            disabled={loading}
            title={t("common.cancel")}
          />
          <MyButton
            type="button"
            variant="default"
            size="default"
            icon={false}
            onClick={() => {
              void handleConfirm(close);
            }}
            disabled={loading || !canStart}
            loading={loading}
            title="staff.impersonate.confirm_action"
          />
        </>
      )}
    >
      <div className="flex flex-col items-center text-center gap-4 py-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <ArrowLeftRight className="h-8 w-8 text-primary" />
        </div>
        <div className="space-y-2">
          <DialogTitle className="text-center">
            {t("staff.impersonate.confirm_title")}
          </DialogTitle>
          <DialogDescription className="text-center">
            {t("staff.impersonate.confirm", { name: staff.name })}
          </DialogDescription>
        </div>
      </div>
    </MyDialog>
  );
}

function StaffResetPasswordDialog({
  staffId,
  staffName,
  open,
  onOpenChange,
}: {
  staffId: string;
  staffName: string;
} & RowDialogState) {
  return (
    <MyDialog
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title="staff.reset_password.title"
    >
      {open ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-medium capitalize text-foreground">{staffName}</p>
          <FormBuilder
            formSchema={StaffResetPasswordFormFieldSchema()}
            grids={1}
            data={STAFF_RESET_PASSWORD_DEFAULTS}
            api={`/staffs/${staffId}/password`}
            mode="create"
            schema={StaffResetPasswordSchema}
            method="PUT"
            queryKey="staffs"
            successMessage="staff.reset_password.success"
            submitTitle="staff.reset_password.submit"
          />
        </div>
      ) : null}
    </MyDialog>
  );
}

/**
 * A staff row's actions (⚙ → Row actions on the staff list): lock/unlock, reset
 * password, edit, login as this staff member, delete.
 */
function StaffRowActions({ staff }: { staff: StaffRow }) {
  const { hasPermission } = usePermissions();
  const { profile } = useProfile();
  const { impersonate, switching } = useStartImpersonation();
  const staffId = String(staff.id);
  const status = String(staff.status ?? "active");

  // Lock / unlock: the new state shows at once, before the list reloads.
  const [override, setOverride] = useState<"active" | "inactive" | null>(null);
  const locked = (override ?? status) === "inactive";
  const nextStatus = locked ? "active" : "inactive";

  useEffect(() => {
    setOverride(null);
  }, [status, staffId]);

  const { mutate, isPending } = useApiMutation<unknown, { status: "active" | "inactive" }>({
    url: `/staffs/${staffId}/status`,
    method: "PUT",
    invalidateKeys: "staffs",
    successMessage: locked ? "staff.account_unlocked" : "staff.account_locked",
    onSuccess: () => setOverride(nextStatus),
  });

  const hasLogin = Boolean(staff.user?.uuid);
  const inactive = status === "inactive";
  const isOwnAccount =
    (profile?.id != null && profile.id === staff.user?.uuid) ||
    (profile?.staff?.id != null && profile.staff.id === staffId);
  const canStart = hasLogin && !inactive && !switching && !isOwnAccount;

  const actions: RowAction[] = [
    {
      key: "lock",
      label: locked ? "staff.unlock_account" : "staff.lock_account",
      icon: locked ? Lock : LockOpen,
      permitted: hasPermission("staffs.status") || hasPermission("staffs.edit"),
      loading: isPending,
      disabled: isPending,
      onSelect: () => mutate({ status: nextStatus }),
    },
    {
      key: "reset_password",
      label: "staff.reset_password.title",
      icon: RotateCcw,
      permitted: hasPermission("staffs.reset-password") || hasPermission("staffs.edit"),
      dialog: (state) => <StaffResetPasswordDialog staffId={staffId} staffName={staff.name} {...state} />,
    },
    {
      key: "edit",
      label: "staff.edit.title",
      icon: Edit,
      href: `/staffs/edit/${staffId}`,
    },
    {
      key: "impersonate",
      label: "staff.impersonate.tooltip",
      icon: ArrowLeftRight,
      permitted: hasPermission("impersonate.staff"),
      // Never on the signed-in staff member's own account.
      visible: !isOwnAccount,
      disabled: !canStart,
      dialog: (state) => (
        <StaffImpersonateDialog
          staff={staff}
          canStart={canStart}
          switching={switching}
          impersonate={impersonate}
          {...state}
        />
      ),
    },
    deleteRowAction({
      api_url: `/staffs/${staffId}`,
      keys: "staffs",
    }),
  ];

  return <RowActions actions={actions} defaultStyle="icons" className="mr-2" />;
}

export const StaffColumns: ColumnDef<StaffRow>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.name.label" />
    ),
    cell: ({ row }) => {
      return (
        <div className="flex min-w-[150px] flex-col">
          <span className="capitalize">{row.original.name}</span>
        </div>
      );
    },
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "username",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.username.label" />
    ),
    cell: ({ row }) => {
      const username = row.original.user?.username;
      return (
        <div className="flex min-w-[150px] flex-col">
          <span className="capitalize">{username}</span>
        </div>
      );
    },
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "roles",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.roles.label" />
    ),
    cell: ({ row }) => {
      const roles = row.original.roles;
      const roleNames = roles
        ?.map((r) => r.name)
        .filter(Boolean)
        .join(", ");
      return (
        <span className="max-w-[200px] truncate capitalize font-medium">
          {roleNames}
        </span>
      );
    },
  },
  {
    accessorKey: "designation",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.designation.label" />
    ),
    cell: ({ row }) => (
      <span className="capitalize">{row.original.designation}</span>
    ),
  },
  {
    accessorKey: "phone",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.phone.label" />
    ),
    cell: ({ row }) => <span>{row.original.phone}</span>,
  },
  {
    accessorKey: "email",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.email.label" />
    ),
    cell: ({ row }) => <span>{row.original.email}</span>,
  },
  {
    accessorKey: "zones",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.zones.label" />
    ),
    cell: ({ row }) => (
      <span>{(row.original.zones ?? []).map((zone) => zone.name).join(", ")}</span>
    ),
  },
  {
    accessorKey: "join_date",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="staff.join_date.label" />
    ),
    cell: ({ row }) => <span>{row.original.join_date}</span>,
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="common.status" />
    ),
    cell: ({ row }) => <StatusCell status={String(row.original.status)} />,
  },
  {
    id: "actions",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="common.actions" className="text-right mr-2" />
    ),
    cell: ({ row }) => <StaffRowActions staff={row.original} />,
  },
];
