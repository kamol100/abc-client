"use client";

import {
  Cell,
  ColumnDef,
  ColumnFiltersState,
  PaginationState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { usePathname } from "next/navigation";
import * as React from "react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useTableLayoutMode } from "@/context/table-layout-provider";
import { cn } from "@/lib/utils";
import { DataTablePagination } from "@/components/data-table/data-table-pagination";
import { listErrorMessage } from "@/components/data-table/list-error";
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton";
import { DataTableToolbar } from "@/components/data-table/toolbar/data-table-toolbar";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { usePersistedColumnVisibility } from "@/components/data-table/use-persisted-column-visibility";
import { RowActionsStyleProvider } from "@/components/data-table/row-actions/row-actions";
import { toRowActionsStyle, type RowActionsStyle } from "@/components/data-table/row-actions/row-actions-style";
import { ROW_ACTION_PAGES, rowActionsKey, type ListPageId } from "@/components/data-table/toolbar/list-pages";
import { useOptionalSettings } from "@/context/app-provider";
import { useTranslation } from "react-i18next";

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData, TValue> {
    className?: string;
  }
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  /**
   * Toolbar content: title, start/center/end items and built-in features.
   * `false` hides the toolbar; `true` (default) shows only the built-ins.
   */
  toolbar?: boolean | DataTableToolbarConfig;
  pagination?: Pagination;
  setCurrentPage?: (page: number) => void;
  isLoading?: boolean;
  isFetching?: boolean;
  setFilter?: (x: string) => void;
  queryKey?: string;
  initialColumnVisibility?: VisibilityState;
  /**
   * For lists that sit in a details view next to other sections: the rows box is always as
   * high as about this many rows (also while loading or empty), under a sticky header; the
   * rest scroll inside it. The sections below never move.
   */
  maxVisibleRows?: number;
  /** Translation key shown when there are no rows, in place of "No results" (for example "Choose a company"). */
  emptyMessage?: string;
  /**
   * The list request's error (`error` of useApiQuery). With no rows to show, the table says why
   * (no permission, not in the plan, could not load) in place of "No results".
   */
  error?: unknown;
  /**
   * The list page whose "Row actions" setting this table follows when it has no
   * toolbar page of its own, e.g. the invoices tab in the client view follows "invoices".
   */
  rowActionsPage?: ListPageId;
  /**
   * Draws this page of rows as cards in place of the table. The toolbar, filter and pagination stay;
   * `skeleton` is shown while loading and should have the cards' shape.
   */
  cards?: {
    render: (rows: TData[]) => React.ReactNode;
    skeleton: React.ReactNode;
  };
  /**
   * A stable id per row (for example the record id). Rows are then kept by that id, not by
   * their place in the list, so what is open in a row (an expanded text, a dialog) stays on
   * the same record when a refresh adds or removes rows above it.
   */
  getRowId?: (row: TData, index: number) => string;
}

type CellRenderer<TData> = ColumnDef<TData, unknown>["cell"];

const isPlainFunction = (value: unknown): value is (props: unknown) => React.ReactNode =>
  typeof value === "function" && !(value.prototype && value.prototype.isReactComponent);

/**
 * Identifies a column's `cell` by its code, not by the function object. A page that
 * builds its columns while rendering hands over a new function every time; the code
 * behind it is the same.
 */
const cellRendererKey = <TData,>(renderer: CellRenderer<TData>): string =>
  isPlainFunction(renderer) ? renderer.toString() : "static";

/**
 * Draws one cell. The column's `cell` function is called here, not mounted as its own
 * component. Mounted directly (flexRender), a new function object counts as a new
 * component: every cell is thrown away and built again on each render of the page, and
 * a dialog opened from a row closes by itself. The caller keys this by the function's
 * code, so a cell whose code really changes still starts fresh.
 */
/**
 * A list with `maxVisibleRows` keeps one height in every state: loading, empty, a few rows
 * or many. Rows differ in height from list to list (one line, or three), so a box measured
 * from the rows would change size each time the data changes and move whatever is below it.
 * The box is the header plus this much per row instead; more rows than fit scroll inside.
 */
const LIMITED_HEADER_PX = 40;
const LIMITED_ROW_PX = 48;

function CellContent<TData>({ cell, rowActionsStyle }: { cell: Cell<TData, unknown>; rowActionsStyle: RowActionsStyle | null }) {
  const renderer = cell.column.columnDef.cell;
  const content = isPlainFunction(renderer) ? renderer(cell.getContext()) : flexRender(renderer, cell.getContext());
  return <RowActionsStyleProvider value={rowActionsStyle}>{content}</RowActionsStyleProvider>;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  toolbar = true,
  pagination: paginationData = undefined,
  setCurrentPage = () => { },
  isFetching = false,
  isLoading = false,
  setFilter = () => { },
  queryKey,
  initialColumnVisibility,
  maxVisibleRows,
  emptyMessage,
  error,
  rowActionsPage,
  cards,
  getRowId,
}: DataTableProps<TData, TValue>) {
  const [rowSelection, setRowSelection] = React.useState({});
  const { t } = useTranslation();
  const pathname = usePathname();
  const toolbarConfig: DataTableToolbarConfig = typeof toolbar === "object" ? toolbar : {};
  // The page's company setting: how each row shows its actions (RowActions reads it).
  const settings = useOptionalSettings();
  const page = rowActionsPage ?? toolbarConfig.page ?? null;
  const pageRowActions = page ? ROW_ACTION_PAGES[page] : undefined;
  const rowActionsStyle: RowActionsStyle | null = page && pageRowActions
    ? toRowActionsStyle(settings?.[rowActionsKey(page)], pageRowActions)
    : null;
  // Column choices are saved only when the column menu is on.
  const columnsEnabled = toolbarConfig.features?.columns === true;
  const { columnVisibility, onColumnVisibilityChange, hasResolvedVisibility } =
    usePersistedColumnVisibility({
      enabled: columnsEnabled,
      pathname: pathname ?? "",
      queryKey,
      columns,
      initialColumnVisibility,
    });
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  );
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const serverPaginated = paginationData !== undefined;
  const declaredPageSize = paginationData?.per_page ?? 20;
  const pageSize = serverPaginated
    ? Math.max(data.length, declaredPageSize)
    : declaredPageSize;
  const pagination = React.useMemo<PaginationState>(
    () => ({ pageIndex: 0, pageSize }),
    [pageSize],
  );

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      pagination,
    },
    enableRowSelection: true,
    ...(getRowId ? { getRowId } : {}),
    manualPagination: serverPaginated,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(serverPaginated ? {} : { getPaginationRowModel: getPaginationRowModel() }),
    getSortedRowModel: getSortedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  });

  const { isFixed } = useTableLayoutMode();
  const rowLimit = maxVisibleRows ?? null;
  const limitHeight = rowLimit !== null ? LIMITED_HEADER_PX + rowLimit * LIMITED_ROW_PX : null;

  const showSkeleton =
    !hasResolvedVisibility || isLoading || (isFetching && data.length === 0);
  const visibleColumnCount = table.getVisibleFlatColumns().length || columns.length;
  const failure = listErrorMessage(error);
  const emptyText = failure ? t(failure.key, failure.params) : t(emptyMessage ?? "data_table.no_results");

  return (
    <div className={cn("flex flex-col", isFixed && "flex-1 min-h-0")}>
      {toolbar && (
        <div className="shrink-0 pb-3">
          <DataTableToolbar
            table={table}
            data={data}
            config={toolbarConfig}
            setFilter={setFilter}
            queryKey={queryKey}
            resultCount={paginationData?.total}
          />
        </div>
      )}

      {/* One themed surface for the rows and the pagination footer. */}
      <div
        className={cn(
          "flex flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow",
          isFixed && "flex-1 min-h-0"
        )}
      >
        <div
          data-table-scroll-container
          className={cn(
            "flex flex-col",
            // Not for a fixed-height list: `flex-1` would size the box by its rows again.
            isFixed && limitHeight === null && "flex-1 min-h-0 overflow-auto",
            // This box scrolls instead of the Table wrapper, so the sticky header holds.
            limitHeight !== null && "shrink-0 overflow-auto overscroll-contain [&>div]:overflow-visible"
          )}
          // The height follows the `maxVisibleRows` prop; a Tailwind class cannot hold it.
          style={limitHeight !== null ? { height: limitHeight } : undefined}
        >
          {cards ? (
            <div className="bg-muted/30 p-3" aria-busy={showSkeleton}>
              {showSkeleton ? (
                cards.skeleton
              ) : data.length > 0 ? (
                cards.render(data)
              ) : (
                <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
                  {emptyText}
                </div>
              )}
            </div>
          ) : showSkeleton ? (
            <DataTableSkeleton
              rows={rowLimit !== null ? Math.min(rowLimit, pagination.pageSize) : pagination.pageSize}
              columns={visibleColumnCount}
              rowHeight={rowLimit !== null ? LIMITED_ROW_PX : undefined}
            />
          ) : (
            <Table>
              <TableHeader
                className={cn(
                  "bg-[hsl(var(--table-header)/0.9)] backdrop-blur-xs",
                  (isFixed || limitHeight !== null) && "sticky top-0 z-10"
                )}
              >
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        colSpan={header.colSpan}
                        className={header.column.columnDef.meta?.className}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody tabIndex={0}>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && "selected"}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          className={cell.column.columnDef.meta?.className}
                        >
                          <CellContent
                            key={cellRendererKey(cell.column.columnDef.cell)}
                            cell={cell}
                            rowActionsStyle={rowActionsStyle}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      {emptyText}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </div>

        {paginationData ? (
          <div className="shrink-0 border-t border-border bg-[hsl(var(--table-header))] px-3 py-2.5">
            <DataTablePagination
              pagination={paginationData}
              setCurrentPage={setCurrentPage}
              queryKey={queryKey}
            />
          </div>
        ) : (
          // A fixed-height list keeps room for the pagination bar until the first page arrives.
          rowLimit !== null && showSkeleton && (
            <div className="shrink-0 border-t border-border bg-[hsl(var(--table-header))] px-3 py-2.5" aria-hidden>
              <div className="h-9" />
            </div>
          )
        )}
      </div>
    </div>
  );
}
