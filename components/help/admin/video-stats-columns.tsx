"use client";

import type { ColumnDef, HeaderContext } from "@tanstack/react-table";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { formatWatchTime } from "@/components/help/admin/video-stats-format";
import type { TenantStatsRow, TutorialStatsRow, ViewerStatsRow } from "@/components/help/admin/video-stats-types";
import { formatRelativeTime } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

function header<T>(title: string) {
  return function Header({ column }: HeaderContext<T, unknown>) {
    return <DataTableColumnHeader column={column} title={title} />;
  };
}

const numberClass = "whitespace-nowrap tabular-nums";

/** A name that opens the staff list narrowed to it (like the zone names in the due report). */
function PickButton({ label, active, onClick, className }: { label: string; active?: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "-mx-2 max-w-full truncate rounded-md px-2 py-0.5 text-left text-sm font-medium",
        active
          ? "bg-primary text-primary-foreground"
          : "underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 hover:bg-muted hover:decoration-solid",
        className,
      )}
    >
      {label}
    </button>
  );
}

function LastWatched({ value }: { value: string | null }) {
  const { i18n } = useTranslation();
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <time dateTime={value} title={new Date(value).toLocaleString(i18n.language)} className="whitespace-nowrap">
      {formatRelativeTime(value, i18n.language)}
    </time>
  );
}

export function useTutorialColumns(
  selected: string | null,
  onPick: (row: TutorialStatsRow) => void,
): ColumnDef<TutorialStatsRow>[] {
  const { t } = useTranslation();
  return useMemo<ColumnDef<TutorialStatsRow>[]>(() => [
    { id: "rank", header: header<TutorialStatsRow>("help.stats.columns.rank"), enableSorting: false, enableHiding: false,
      cell: ({ row }) => <span className={cn(numberClass, "text-muted-foreground")}>{row.index + 1}</span> },
    { id: "tutorial", header: header<TutorialStatsRow>("help.stats.columns.tutorial"), enableSorting: false, enableHiding: false,
      cell: ({ row }) => (
        <div className="min-w-0 max-w-[22rem]">
          <PickButton label={row.original.title} active={row.original.id === selected} onClick={() => onPick(row.original)} />
          {row.original.category && <p className="truncate text-xs text-muted-foreground">{row.original.category}</p>}
        </div>
      ) },
    { accessorKey: "viewers", header: header<TutorialStatsRow>("help.stats.columns.viewers"), enableSorting: false,
      cell: ({ row }) => <span className={cn(numberClass, "font-semibold")}>{row.original.viewers}</span> },
    { accessorKey: "views", header: header<TutorialStatsRow>("help.stats.columns.views"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{row.original.views}</span> },
    { accessorKey: "tenants", header: header<TutorialStatsRow>("help.stats.columns.tenants"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{row.original.tenants}</span> },
    { accessorKey: "watched_seconds", header: header<TutorialStatsRow>("help.stats.columns.watch_time"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{formatWatchTime(row.original.watched_seconds, t)}</span> },
    { accessorKey: "average_seconds", header: header<TutorialStatsRow>("help.stats.columns.average"), enableSorting: false,
      cell: ({ row }) => (
        <span className={numberClass}>
          {formatWatchTime(row.original.average_seconds, t)}
          {row.original.duration_seconds ? <span className="text-muted-foreground"> / {formatWatchTime(row.original.duration_seconds, t)}</span> : null}
        </span>
      ) },
    { accessorKey: "completion_rate", header: header<TutorialStatsRow>("help.stats.columns.completion"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{row.original.viewers > 0 ? `${row.original.completion_rate}%` : "—"}</span> },
    { accessorKey: "last_watched_at", header: header<TutorialStatsRow>("help.stats.columns.last_watched"), enableSorting: false,
      cell: ({ row }) => <LastWatched value={row.original.last_watched_at} /> },
  ], [onPick, selected, t]);
}

export function useTenantColumns(onPick: (row: TenantStatsRow) => void): ColumnDef<TenantStatsRow>[] {
  const { t } = useTranslation();
  return useMemo<ColumnDef<TenantStatsRow>[]>(() => [
    { id: "company", header: header<TenantStatsRow>("help.stats.columns.company"), enableSorting: false, enableHiding: false,
      cell: ({ row }) => row.original.company_uuid
        ? <PickButton label={row.original.company_name ?? "—"} onClick={() => onPick(row.original)} className="max-w-[16rem]" />
        : <span>{row.original.company_name ?? "—"}</span> },
    { id: "reseller", header: header<TenantStatsRow>("help.stats.columns.reseller"), enableSorting: false,
      cell: ({ row }) => row.original.reseller_name
        ? <span className="block max-w-[14rem] truncate">{row.original.reseller_name}</span>
        : <span className="text-muted-foreground">{t("help.stats.company_staff")}</span> },
    { accessorKey: "viewers", header: header<TenantStatsRow>("help.stats.columns.staff_count"), enableSorting: false,
      cell: ({ row }) => <span className={cn(numberClass, "font-semibold")}>{row.original.viewers}</span> },
    { accessorKey: "videos", header: header<TenantStatsRow>("help.stats.columns.videos"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{row.original.videos}</span> },
    { accessorKey: "views", header: header<TenantStatsRow>("help.stats.columns.views"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{row.original.views}</span> },
    { accessorKey: "watched_seconds", header: header<TenantStatsRow>("help.stats.columns.watch_time"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{formatWatchTime(row.original.watched_seconds, t)}</span> },
    { accessorKey: "last_watched_at", header: header<TenantStatsRow>("help.stats.columns.last_watched"), enableSorting: false,
      cell: ({ row }) => <LastWatched value={row.original.last_watched_at} /> },
  ], [onPick, t]);
}

export function useViewerColumns(): ColumnDef<ViewerStatsRow>[] {
  const { t } = useTranslation();
  return useMemo<ColumnDef<ViewerStatsRow>[]>(() => [
    { id: "staff", header: header<ViewerStatsRow>("help.stats.columns.staff"), enableSorting: false, enableHiding: false,
      cell: ({ row }) => (
        <div className="min-w-0 max-w-[16rem]">
          <p className="truncate font-medium">{row.original.staff_name ?? "—"}</p>
          {row.original.username && <p className="truncate text-xs text-muted-foreground">{row.original.username}</p>}
        </div>
      ) },
    { id: "company", header: header<ViewerStatsRow>("help.stats.columns.company"), enableSorting: false,
      cell: ({ row }) => <span className="block max-w-[14rem] truncate">{row.original.company_name ?? "—"}</span> },
    { id: "reseller", header: header<ViewerStatsRow>("help.stats.columns.reseller"), enableSorting: false,
      cell: ({ row }) => row.original.reseller_name
        ? <span className="block max-w-[14rem] truncate">{row.original.reseller_name}</span>
        : <span className="text-muted-foreground">{t("help.stats.company_staff")}</span> },
    { accessorKey: "videos", header: header<ViewerStatsRow>("help.stats.columns.videos_finished"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{t("help.stats.finished_of", { finished: row.original.completed_videos, total: row.original.videos })}</span> },
    { accessorKey: "views", header: header<ViewerStatsRow>("help.stats.columns.views"), enableSorting: false,
      cell: ({ row }) => <span className={numberClass}>{row.original.views}</span> },
    { accessorKey: "watched_seconds", header: header<ViewerStatsRow>("help.stats.columns.watch_time"), enableSorting: false,
      cell: ({ row }) => <span className={cn(numberClass, "font-semibold")}>{formatWatchTime(row.original.watched_seconds, t)}</span> },
    { accessorKey: "last_watched_at", header: header<ViewerStatsRow>("help.stats.columns.last_watched"), enableSorting: false,
      cell: ({ row }) => <LastWatched value={row.original.last_watched_at} /> },
  ], [t]);
}
