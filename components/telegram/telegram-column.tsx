"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { CircleCheck, CircleOff, Edit, Send } from "lucide-react";
import MyBadge from "@/components/my-badge";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import TelegramForm from "@/components/telegram/telegram-form";
import { TelegramRow } from "@/components/telegram/telegram-type";

/** Active: green with a check. Inactive (switched off, or not set up yet): muted with "off". */
function TelegramStatusCell({ status }: { status: TelegramRow["status"] }) {
  const { t } = useTranslation();
  const active = status === "active";

  return (
    <MyBadge
      type={active ? "success" : "closed"}
      icon={active ? CircleCheck : CircleOff}
      variant="soft"
      size="sm"
      data-testid={`telegram-status-${status}`}
    >
      {t(`telegram.status.options.${status}`)}
    </MyBadge>
  );
}

function TelegramActionsCell({ row }: { row: TelegramRow }) {
  const { hasPermission } = usePermissions();
  // The API checks the bot token, the chat and the bot's right to post, then posts a test message.
  // Either answer is a toast: telegram.check.ok, or telegram.check.errors.{reason}.
  const test = useApiMutation({
    url: `/telegram/${row.id}/test`,
    successMessage: "telegram.check.ok",
    defaultErrorMessage: "telegram.check.errors.failed",
  });

  return (
    <RowActions
      defaultStyle="icons"
      className="mr-3"
      empty={null}
      actions={[
        {
          key: "test",
          label: "telegram.check.button",
          icon: Send,
          permitted: hasPermission("telegram.test"),
          loading: test.isPending,
          disabled: test.isPending,
          onSelect: () => test.mutate(),
        },
        {
          key: "edit",
          label: "telegram.edit_title",
          icon: Edit,
          permitted: hasPermission("telegram.edit"),
          dialog: (state) => (
            <TelegramForm mode="edit" data={{ id: row.id }} api="/telegram" method="PUT" {...state} />
          ),
        },
        deleteRowAction({
          permitted: hasPermission("telegram.delete"),
          api_url: `/telegram/${row.id}`,
          keys: "telegram",
          confirmMessage: "telegram.delete_confirmation",
          buttonText: "common.confirm_delete",
        }),
      ]}
    />
  );
}

export function getTelegramColumns(): ColumnDef<TelegramRow>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="telegram.name.label" />
      ),
      cell: ({ row }) => <div className="font-medium">{row.original.name}</div>,
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: "zones",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="telegram.zones.label" />
      ),
      cell: ({ row }) => (
        <div className="max-w-[280px] truncate">
          {row.original.zones?.map((zone) => zone.name).join(", ")}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "telegram_channel_id",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="telegram.telegram_channel_id.label" />
      ),
      cell: ({ row }) => <div>{row.original.telegram_channel_id}</div>,
      enableSorting: false,
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="telegram.status.label" />
      ),
      cell: ({ row }) => <TelegramStatusCell status={row.original.status} />,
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
      cell: ({ row }) => <TelegramActionsCell row={row.original} />,
    },
  ];
}
