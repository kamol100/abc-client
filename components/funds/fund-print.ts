import type { FieldConfig } from "@/components/form-builder/types";
import type { PrintReportConfig } from "@/components/data-table/print/print-report-types";
import { fromDay, toDay, type FundStatementPeriod } from "@/components/funds/fund-statement-period";
import type { FundRow, StatementFund, StatementPayload } from "@/components/funds/fund-type";
import { toNumber } from "@/lib/helper/helper";

/** Fund names are stored in lower case; the list shows them capitalised, and so does the paper. */
export const capitalizeWords = (value: string): string => value.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());

/** Print on the funds list: every column the list shows. */
export const FUND_PRINT_REPORT: PrintReportConfig<FundRow> = {
  id: "funds",
  title: "fund.title_plural",
  url: "funds",
  columns: [
    { id: "short_name", label: "fund.short_name.label", listColumn: "short_name", value: (row) => row.short_name },
    { id: "name", label: "fund.name.label", listColumn: "name", value: (row) => capitalizeWords(row.name) },
    { id: "staff", label: "fund.staff.label", listColumn: "staff.name", groupable: true, value: (row) => row.staff?.name },
    {
      id: "account_number",
      label: "fund.account_number.label",
      listColumn: "account_number",
      value: (row) => row.account_number,
    },
    { id: "balance", label: "fund.balance.label", listColumn: "balance", money: true, value: (row) => row.balance },
    {
      id: "today_collection",
      label: "fund.today_collection.label",
      listColumn: "today_collection",
      money: true,
      value: (row) => row.today_collection,
    },
    {
      id: "this_month_collection",
      label: "fund.this_month_collection.label",
      listColumn: "this_month_collection",
      money: true,
      value: (row) => row.this_month_collection,
    },
  ],
};

/** The statement's filters in the print dialog: the period and one fund. */
export const fundStatementPrintFilters = (): FieldConfig[] => [
  { type: "dateRange", name: "period", placeholder: "fund_statement.period" },
  {
    type: "dropdown",
    name: "fund_id",
    placeholder: "fund_statement.fund",
    api: "/dropdown-funds",
    valueMapping: { idKey: "uuid", labelKey: "name" },
    isClearable: true,
  },
];

/** The dialog's period as the print dialog's date filter holds it (local dates). */
export const fundStatementPrintValues = (period: FundStatementPeriod) => ({
  period: { from: fromDay(period.from), to: fromDay(period.to) },
});

/**
 * The print dialog's filter as GET /fund-statement wants it: `period` ("from,to" or one day)
 * becomes from/to. The statement always covers a period, so an emptied date means today.
 */
export function fundStatementPrintParams(params: Record<string, string>): Record<string, string> {
  const { period, ...rest } = params;
  const [from, to] = (period ?? "").split(",").filter(Boolean);
  const today = toDay(new Date());
  return { ...rest, from: from ?? today, to: to ?? from ?? today };
}

const otherOut = (row: StatementFund): number =>
  toNumber(row.withdrawn) + toNumber(row.expense) + toNumber(row.salary);

/**
 * Print in the fund statement: the statement's own columns, and as extras the staff, the
 * three parts of "Other out" and the balance now. Totals are the sums of the printed funds.
 */
export const FUND_STATEMENT_PRINT_REPORT: PrintReportConfig<StatementFund> = {
  id: "fund-statement",
  title: "fund.statement.title",
  url: "fund-statement",
  dateField: "period",
  params: fundStatementPrintParams,
  rowsOf: (data) => (data as Partial<StatementPayload> | null)?.funds ?? [],
  footerTotal: "closing",
  columns: [
    { id: "fund", label: "fund.statement.columns.fund", listColumn: "fund", value: (row) => capitalizeWords(row.name) },
    { id: "staff", label: "fund.staff.label", groupable: true, value: (row, t) => row.staff ?? t("fund.statement.no_staff") },
    { id: "opening", label: "fund.statement.columns.opening", listColumn: "opening", money: true, value: (row) => row.opening },
    {
      id: "collected",
      label: "fund.statement.columns.collected",
      listColumn: "collected",
      money: true,
      value: (row) => row.collected,
    },
    { id: "received", label: "fund.statement.columns.received", listColumn: "received", money: true, value: (row) => row.received },
    {
      id: "handed_over",
      label: "fund.statement.columns.handed_over",
      listColumn: "handed_over",
      money: true,
      value: (row) => row.handed_over,
    },
    { id: "withdrawn", label: "fund_statement.sources.withdraw", money: true, value: (row) => row.withdrawn },
    { id: "expense", label: "fund_statement.sources.expense", money: true, value: (row) => row.expense },
    { id: "salary", label: "fund_statement.sources.salary", money: true, value: (row) => row.salary },
    {
      id: "other_out",
      label: "fund.statement.columns.other_out",
      listColumn: "other_out",
      money: true,
      value: (row) => otherOut(row),
    },
    { id: "closing", label: "fund.statement.columns.closing", listColumn: "closing", money: true, value: (row) => row.closing },
    { id: "balance", label: "fund.balance.label", money: true, value: (row) => row.balance },
    {
      id: "check",
      label: "fund.statement.columns.check",
      listColumn: "check",
      value: (row, t) => t(row.proven ? "fund.statement.proven" : "fund.statement.not_proven"),
    },
  ],
};
