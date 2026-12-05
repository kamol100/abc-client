"use client";

import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Edit } from "lucide-react";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { usePermissions } from "@/context/app-provider";
import TelegramForm from "@/components/telegram/telegram-form";
import { TelegramRow } from "@/components/telegram/telegram-type";

function TelegramStatusCell({ status }: { status: TelegramRow["status"] }) {
  const { t } = useTranslation();

  return <span>{t(`telegram.status.options.${status}`)}</span>;
}

function TelegramActionsCell({ row }: { row: TelegramRow }) {
  const { hasPermission } = usePermissions();

  return (
    <RowActions
      defaultStyle="icons"
      className="mr-3"
      empty={null}
      actions={[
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
