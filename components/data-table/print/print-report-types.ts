import type { TFunction } from "i18next";

export type PrintAlign = "left" | "center" | "right";

export type PrintOrientation = "portrait" | "landscape";

/** One column a list can print. */
export type PrintColumn<TRow> = {
  /** Stable id: saved in the staff's print settings. */
  id: string;
  /** Translation key of the column heading. */
  label: string;
  /**
   * The list table's column (id or accessorKey). The column starts ticked when the table
   * shows it. Without one the column is an "extra" the table does not have.
   */
  listColumn?: string;
  /** Start ticked. Only for columns without `listColumn`. Default false. */
  defaultVisible?: boolean;
  /** Default "left"; money columns default to "right". */
  align?: PrintAlign;
  /** Long text (notes) may wrap. Other columns keep to one line. */
  wrap?: boolean;
  /** `value` is a number; it is formatted as money and added up in the totals. */
  money?: boolean;
  /** Offered in "Group by". */
  groupable?: boolean;
  // Method syntax on purpose: a PrintReportConfig<ExpenseRow> must fit the toolbar's
  // PrintReportConfig<unknown>, and method parameters are checked bivariantly.
  // For a money column, null prints as a blank cell (and adds nothing); undefined prints 0.
  value(row: TRow, t: TFunction): string | number | null | undefined;
};

/** What a list page hands the toolbar to offer Print. */
export type PrintReportConfig<TRow> = {
  /** Names the saved print settings and the query, e.g. "expenses". */
  id: string;
  /** Translation key: the dialog heading and the report's default title. */
  title: string;
  /** The list endpoint. It answers `print=1` with every matching row (see listPerPage in the API). */
  url: string;
  columns: PrintColumn<TRow>[];
  /** The filter field (a dateRange) that the Today / This month … buttons set. */
  dateField?: string;
  /**
   * The query as the list itself sends it: the same renames and fixed values the list adds
   * to its filter (e.g. only the staff's own payments). Without it the filter goes as it is.
   */
  params?(params: Record<string, string>): Record<string, string>;
  /**
   * The rows, for an endpoint that is not a paginated list (it gets the answer's `data`).
   * Without it the rows are `data.data`, as every list sends them.
   */
  rowsOf?(data: unknown): TRow[];
  /**
   * The money column the dialog's footer totals while it is printed (e.g. a statement's
   * closing). Without it, the first money column being printed.
   */
  footerTotal?: string;
};

/** The staff's choices, kept per list in this browser. */
export type PrintSettings = {
  /** Every column in print order; `visible` false = not printed. "__sl" is the serial number. */
  columns: { id: string; visible: boolean }[];
  orientation: PrintOrientation;
  /** A groupable column id, or null. */
  groupBy: string | null;
  showTotals: boolean;
  showFilters: boolean;
  showSignatures: boolean;
};

export const SERIAL_COLUMN_ID = "__sl";
