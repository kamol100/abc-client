"use client";

import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import MyButton from "@/components/my-button";
import StatChips, { type StatChip } from "@/components/stat-chips";
import { NoticeConfirmAction } from "@/components/notice-authoring/notice-confirm-action";
import { NOTICE_LIST_QUERY_KEY } from "@/components/notice-authoring/notice-form";
import { NoticeStatusBadge } from "@/components/notice-authoring/notice-status-badge";
import { audienceSummary, placementSummary, windowSummary } from "@/components/notice-authoring/notice-summary";
import type { NoticeAuthorConfig, NoticeRow, NoticeStats } from "@/components/notice-authoring/notice-authoring-type";
import { NOTICE_MARK_TONE } from "@/components/notices/notice-text";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { type ApiResponse, type PaginatedData } from "@/hooks/use-api-query";
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";
import type { ColumnDef } from "@tanstack/react-table";
import { BellRing, CalendarClock, CircleAlert, Edit, Eye, ListChecks, Plus, Send, Square } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

export const NOTICE_TABS = ["all", "active", "scheduled", "draft", "ended"] as const;
export type NoticeTab = (typeof NOTICE_TABS)[number];

type NoticeListData = PaginatedData<NoticeRow> & { stats: NoticeStats };

/** The author's notices: tabs by status, search, counts, and the row actions. */
export function NoticeTable({ author }: { author: NoticeAuthorConfig }) {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const [tab, setTab] = useState<NoticeTab>("all");
  const [filterValue, setFilter] = useState<string | null>(null);
  const params = useMemo(
    () => ({ tab, ...(filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : {}) }),
    [tab, filterValue],
  );

  const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<ApiResponse<NoticeListData>>({
    queryKey: [NOTICE_LIST_QUERY_KEY, author.api],
    url: author.api,
    params,
  });
  const rows = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const stats = data?.data?.stats;
  const columns = useNoticeColumns(author);

  const chips: StatChip[] = [
    { key: "active", label: "notice_authoring.stats.active", icon: BellRing, amount: stats?.active ?? 0, format: "count" },
    { key: "scheduled", label: "notice_authoring.stats.scheduled", icon: CalendarClock, amount: stats?.scheduled ?? 0, format: "count" },
    ...(author.kind === "platform"
      ? [{ key: "rules", label: "notice_authoring.stats.rules_on", icon: ListChecks, amount: stats?.rules_on ?? 0, format: "count" as const }]
      : []),
    {
      key: "waiting",
      label: "notice_authoring.stats.not_acknowledged",
      icon: CircleAlert,
      tone: (stats?.not_acknowledged ?? 0) > 0 ? "text-destructive" : undefined,
      amount: stats?.not_acknowledged ?? 0,
      format: "count",
    },
  ];

  const toolbar: DataTableToolbarConfig = {
    // Not in list-pages.ts: no ⚙ list settings, the filter opens inline.
    page: null,
    title: pagination?.total ? `${t(`notice_authoring.list_title.${author.kind}`)} (${pagination.total})` : t(`notice_authoring.list_title.${author.kind}`),
    start: [
      {
        key: "tabs",
        mobile: "row",
        node: (
          <div role="tablist" aria-label={t("notice_authoring.tabs.label")} className="flex flex-wrap gap-1">
            {NOTICE_TABS.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={key === tab}
                data-testid={`notice-tab-${key}`}
                onClick={() => setTab(key)}
                className={cn(
                  "h-8 rounded-md px-3 text-sm font-medium transition-colors",
                  key === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                )}
              >
                {t(`notice_authoring.tabs.${key}`)}
              </button>
            ))}
          </div>
        ),
      },
    ],
    end: [
      {
        key: "rules",
        show: author.kind === "platform" && hasPermission("platform-notices.rules"),
        inFilterRow: false,
        node: <MyButton icon={false} variant="outline" url="/platform-notices/rules" title="notice_authoring.rules.link" />,
      },
    ],
    features: {
      columns: true,
      filter: {
        filter: [{ type: "text" as const, name: "search", watchForFilter: true, placeholder: "notice_authoring.search_placeholder" }],
      },
      add: hasPermission(`${author.api}.create`) ? (
        <MyButton url={`${author.basePath}/create`} variant="default" icon={false}>
          <Plus aria-hidden />
          {t("notice_authoring.new")}
        </MyButton>
      ) : undefined,
    },
  };

  return (
    <div className="flex flex-col gap-3">
      <StatChips items={chips} isLoading={isLoading} />
      <DataTable
        error={listError}
        data={rows}
        columns={columns}
        setFilter={setFilter}
        toolbar={toolbar}
        pagination={pagination}
        setCurrentPage={setCurrentPage}
        isLoading={isLoading}
        isFetching={isFetching}
      />
      {author.kind === "platform" ? <p className="text-xs text-muted-foreground">{t("notice_authoring.rules_note")}</p> : null}
    </div>
  );
}

function useNoticeColumns(author: NoticeAuthorConfig): ColumnDef<NoticeRow>[] {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { hasPermission } = usePermissions();

  return useMemo<ColumnDef<NoticeRow>[]>(
    () => [
      {
        accessorKey: "title_en",
        header: ({ column }) => <DataTableColumnHeader column={column} title="notice_authoring.columns.notice" />,
        cell: ({ row }) => {
          const notice = row.original;
          return (
            <div className="flex max-w-80 items-start gap-2">
              <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full border", NOTICE_MARK_TONE[notice.severity])} />
              <div className="min-w-0">
                <div className="truncate font-medium">{language === "bn" && notice.title_bn ? notice.title_bn : notice.title_en}</div>
                <div className="text-xs text-muted-foreground">{t(`notice_authoring.severity.${notice.severity}`)}</div>
              </div>
            </div>
          );
        },
        enableHiding: false,
        enableSorting: false,
      },
      {
        id: "audience",
        header: ({ column }) => <DataTableColumnHeader column={column} title="notice_authoring.columns.audience" />,
        cell: ({ row }) => <span className="text-sm">{audienceSummary(row.original, author, t)}</span>,
        enableSorting: false,
      },
      {
        id: "placement",
        header: ({ column }) => <DataTableColumnHeader column={column} title="notice_authoring.columns.placement" />,
        cell: ({ row }) => <span className="text-sm">{placementSummary(row.original, t)}</span>,
        enableSorting: false,
      },
      {
        id: "window",
        header: ({ column }) => <DataTableColumnHeader column={column} title="notice_authoring.columns.window" />,
        cell: ({ row }) => <span className="whitespace-nowrap text-sm">{windowSummary(row.original, language, t)}</span>,
        enableSorting: false,
      },
      {
        id: "seen",
        header: ({ column }) => <DataTableColumnHeader column={column} title="notice_authoring.columns.seen" />,
        cell: ({ row }) => {
          const notice = row.original;
          if (notice.status === "draft") return <span className="text-muted-foreground">—</span>;
          return (
            <span className="whitespace-nowrap text-sm">
              {notice.requires_ack
                ? t("notice_authoring.seen_ack", { seen: notice.seen ?? 0, ack: notice.acknowledged ?? 0 })
                : t("notice_authoring.seen_only", { seen: notice.seen ?? 0 })}
            </span>
          );
        },
        enableSorting: false,
      },
      {
        accessorKey: "display_status",
        header: ({ column }) => <DataTableColumnHeader column={column} title="notice_authoring.columns.status" />,
        cell: ({ row }) => <NoticeStatusBadge status={row.original.display_status} />,
        enableSorting: false,
      },
      {
        id: "actions",
        header: ({ column }) => <DataTableColumnHeader column={column} className="mr-3 flex justify-end" title="common.actions" />,
        cell: ({ row }) => {
          const notice = row.original;
          const status = notice.display_status;
          return (
            <RowActions
              defaultStyle="dropdown"
              className="mr-3"
              actions={[
                { key: "receipts", label: "notice_authoring.actions.receipts", icon: Eye, href: `${author.basePath}/${notice.id}`, visible: status !== "draft" },
                { key: "edit", label: "notice_authoring.actions.edit", icon: Edit, href: `${author.basePath}/edit/${notice.id}`, permitted: hasPermission(`${author.api}.edit`), visible: status !== "ended" },
                {
                  key: "publish",
                  label: "notice_authoring.actions.publish",
                  icon: Send,
                  permitted: hasPermission(`${author.api}.publish`),
                  visible: status === "draft",
                  dialog: (state) => <NoticeConfirmAction {...state} author={author} id={notice.id} action="publish" />,
                },
                {
                  key: "end",
                  label: "notice_authoring.actions.end",
                  icon: Square,
                  permitted: hasPermission(`${author.api}.publish`),
                  visible: status === "active" || status === "scheduled",
                  dialog: (state) => <NoticeConfirmAction {...state} author={author} id={notice.id} action="end" />,
                },
                deleteRowAction({
                  api_url: `/${author.api}/${notice.id}`,
                  keys: NOTICE_LIST_QUERY_KEY,
                  confirmMessage: "notice_authoring.delete_confirmation",
                  buttonText: "common.confirm_delete",
                  permitted: hasPermission(`${author.api}.delete`),
                  visible: status === "draft" || status === "ended",
                }),
              ]}
            />
          );
        },
      },
    ],
    [author, hasPermission, language, t],
  );
}
