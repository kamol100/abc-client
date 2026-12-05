"use client";

import { useEffect, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import {
  CircleCheck,
  CircleHelp,
  CircleStop,
  CircleX,
  Clock,
  LoaderCircle,
  RefreshCw,
  ArchiveRestore,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { Badge } from "@/components/ui/badge";
import { usePermissions } from "@/context/app-provider";
import { cellIndex } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { useCommunicationQueueResend } from "./communication-queue-resend-button";
import { useCommunicationQueueStop } from "./communication-queue-stop-button";
import { CommunicationQueueDeleteDialog } from "./communication-queue-delete-button";
import { CommunicationQueueRestoreDialog } from "./communication-queue-restore-button";
import type { CommunicationQueueRow } from "./communication-queue-type";

const MESSAGE_MAX_LENGTH = 50;

type GetPagination = () => Pagination | undefined;

/** "archive": the deleted-SMS list, with Deleted At and Restore / Delete permanently actions. */
export type CommunicationQueueColumnsVariant = "queue" | "archive";

export function getCommunicationQueueColumns(
  getPagination: GetPagination,
  variant: CommunicationQueueColumnsVariant = "queue",
): ColumnDef<CommunicationQueueRow>[] {
  const deletedAtColumn: ColumnDef<CommunicationQueueRow>[] =
    variant === "archive"
      ? [
          {
            accessorKey: "deleted_at",
            header: ({ column }) => (
              <DataTableColumnHeader column={column} title="communication_queue.deleted_at.label" />
            ),
            cell: ({ row }) => (
              <div className="text-muted-foreground">{row.original.deleted_at ?? "—"}</div>
            ),
            enableSorting: false,
          },
        ]
      : [];

  return [
    {
      id: "sl",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="communication_queue.sl" />
      ),
      cell: ({ row }) => (
        <div className="font-medium">
          {cellIndex(row.index, getPagination())}
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "sms_to",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.sms_to.label"
        />
      ),
      cell: ({ row }) => (
        <div className="text-muted-foreground">
          {row.original.sms_to ?? "—"}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "sms_from",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.sms_from.label"
        />
      ),
      cell: ({ row }) => (
        <div className="text-muted-foreground">
          {row.original.sms_from ?? "—"}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "sms_type",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.sms_type.label"
        />
      ),
      cell: ({ row }) => (
        <div className="capitalize">
          {row.original.sms_type?.split("_")?.join(" ") ?? "—"}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "sms_count",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.sms_count.label"
        />
      ),
      cell: ({ row }) => (
        <div className="text-center tabular-nums">
          {row.original.sms_count ?? "—"}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "message",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.message.label"
        />
      ),
      cell: ({ row }) => (
        <CommunicationQueueMessageCell message={row.original.message} />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.status.label"
        />
      ),
      cell: ({ row }) => (
        <CommunicationQueueStatusCell status={row.original.status} />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "comment",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.comment.label"
        />
      ),
      cell: ({ row }) => (
        <div className="text-muted-foreground max-w-[150px] truncate">
          {row.original.comment ?? "—"}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "send_at",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.send_at.label"
        />
      ),
      cell: ({ row }) => (
        <div className="text-muted-foreground">
          {row.original.send_at ?? "—"}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: "expire_at",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="communication_queue.expire_at.label"
        />
      ),
      cell: ({ row }) => (
        <div className="text-muted-foreground">
          {row.original.expire_at ?? "—"}
        </div>
      ),
      enableSorting: false,
    },
    ...deletedAtColumn,
    {
      id: "actions",
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          className="flex justify-end capitalize mr-3"
          title="common.actions"
        />
      ),
      cell: ({ row }) =>
        variant === "archive" ? (
          <CommunicationQueueArchiveActionsCell item={row.original} />
        ) : (
          <CommunicationQueueActionsCell item={row.original} />
        ),
      enableSorting: false,
      enableHiding: false,
    },
  ];
}

function CommunicationQueueMessageCell({ message }: { message?: string | null }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const text = message ?? "";

  useEffect(() => {
    setExpanded(false);
  }, [message]);
  const truncated =
    text.length > MESSAGE_MAX_LENGTH
      ? `${text.slice(0, MESSAGE_MAX_LENGTH)}…`
      : text;

  if (!text) return <span className="text-muted-foreground">—</span>;

  if (text.length <= MESSAGE_MAX_LENGTH) {
    return (
      <span className="text-sm break-words max-w-[200px] inline-block">
        {text}
      </span>
    );
  }

  return (
    <div
      className={
        expanded
          ? "max-w-[200px] text-sm"
          : "flex max-w-[200px] flex-nowrap items-baseline gap-1 overflow-hidden text-sm"
      }
    >
      <span className={expanded ? "break-words" : "min-w-0 flex-1 truncate"}>
        {expanded ? text : truncated}
      </span>
      {!expanded ? null : " "}
      <button
        type="button"
        className="shrink-0 whitespace-nowrap text-blue-600 hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 text-xs font-normal p-0 align-baseline"
        onClick={() => setExpanded((v) => !v)}
      >
        {expanded
          ? t("communication_queue.message.show_less")
          : t("communication_queue.message.show_more")}
      </button>
    </div>
  );
}

const STATUS_BADGES: Record<string, { icon: LucideIcon; className: string; iconClassName?: string }> = {
  pending: { icon: Clock, className: "theme-badge-warning" },
  processing: { icon: LoaderCircle, className: "theme-badge-info", iconClassName: "motion-safe:animate-spin" },
  completed: { icon: CircleCheck, className: "theme-badge-success" },
  sent: { icon: CircleCheck, className: "theme-badge-success" },
  failed: { icon: CircleX, className: "theme-badge-danger" },
  stop: { icon: CircleStop, className: "theme-badge-danger" },
  unknown: { icon: CircleHelp, className: "theme-badge-muted" },
};

function CommunicationQueueStatusCell({
  status,
}: {
  status?: string | null;
}) {
  const { t } = useTranslation();
  const key = status && STATUS_BADGES[status] ? status : "unknown";
  const { icon: Icon, className, iconClassName } = STATUS_BADGES[key];

  return (
    <Badge variant="outline" className={cn("gap-1 whitespace-nowrap", className)}>
      <Icon className={cn("size-3.5 shrink-0", iconClassName)} aria-hidden />
      {t(`communication_queue.status.options.${key}`)}
    </Badge>
  );
}

function CommunicationQueueActionsCell({
  item,
}: {
  item: CommunicationQueueRow;
}) {
  const { hasPermission } = usePermissions();
  const itemId = typeof item.id === "number" ? String(item.id) : item.id;
  const { resend, isPending: resending } = useCommunicationQueueResend(itemId);
  const { stop, isPending: stopping } = useCommunicationQueueStop(itemId);

  return (
    <RowActions
      defaultStyle="icons"
      className="mr-3"
      empty="—"
      actions={[
        {
          key: "resend",
          label: "communication_queue.resend",
          icon: RefreshCw,
          permitted: hasPermission("communication-queue.resend"),
          visible: item.status === "stop" || item.status === "failed",
          loading: resending,
          disabled: resending,
          onSelect: () => resend(),
        },
        {
          // Only SMS still waiting can be stopped; processing ones are already with the gateway.
          key: "stop",
          label: "communication_queue.stop",
          icon: CircleStop,
          permitted: hasPermission("communication-queue.stop"),
          visible: item.status === "pending",
          loading: stopping,
          disabled: stopping,
          onSelect: () => stop(),
        },
        {
          // Delete works for every status; it asks for a reason first.
          key: "delete",
          label: "communication_queue.delete",
          icon: Trash2,
          danger: true,
          permitted: hasPermission("communication-queue.delete"),
          dialog: (state) => <CommunicationQueueDeleteDialog smsId={itemId} {...state} />,
        },
      ]}
    />
  );
}

/** Archive row: restore it, or delete it for good (standard delete confirm). */
function CommunicationQueueArchiveActionsCell({ item }: { item: CommunicationQueueRow }) {
  const { hasPermission } = usePermissions();
  const itemId = typeof item.id === "number" ? String(item.id) : item.id;

  return (
    <RowActions
      defaultStyle="icons"
      className="mr-3"
      empty="—"
      actions={[
        {
          key: "restore",
          label: "communication_queue.restore.label",
          icon: ArchiveRestore,
          permitted: hasPermission("communication-queue.restore"),
          dialog: (state) => <CommunicationQueueRestoreDialog smsId={itemId} {...state} />,
        },
        deleteRowAction({
          label: "communication_queue.force_delete.label",
          permitted: hasPermission("communication-queue.force-delete"),
          api_url: `/communication-queue/${itemId}/force`,
          keys: "communicationQueueArchive",
          confirmMessage: "communication_queue.force_delete.confirm_one",
          message: "communication_queue.force_delete.success",
        }),
      ]}
    />
  );
}
