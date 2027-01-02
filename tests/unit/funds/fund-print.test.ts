import { describe, expect, test, vi } from "vitest";
import type { TFunction } from "i18next";
import { buildPrintReport } from "@/components/data-table/print/print-report-build";
import { defaultPrintSettings } from "@/components/data-table/print/print-report-settings";
import {
  FUND_PRINT_REPORT,
  FUND_STATEMENT_PRINT_REPORT,
  fundStatementPrintParams,
  fundStatementPrintValues,
} from "@/components/funds/fund-print";
import type { FundRow, StatementFund } from "@/components/funds/fund-type";

const t = ((key: string) => key) as unknown as TFunction;

const statementFund = (overrides: Partial<StatementFund>): StatementFund => ({
  id: "f",
  name: "cash fund",
  staff: null,
  opening: 0,
  collected: 0,
  received: 0,
  handed_over: 0,
  withdrawn: 0,
  expense: 0,
  salary: 0,
  closing: 0,
  balance: 0,
  proven: true,
  ...overrides,
});

describe("Fund list print", () => {
  // ফান্ডের নাম বড় হাতের অক্ষরে ছাপা হয় আর ব্যালেন্স ও কালেকশনের যোগফল ঠিক হয় কি না যাচাই করি।
  test("Fund rows: names print capitalised; balance and collections each add up", () => {
    const rows = [
      { id: 1, name: "cash fund", short_name: "CSH", balance: 1500, today_collection: 200, this_month_collection: 900, deletable: 1 },
      { id: 2, name: "bank asia", short_name: "BNK", balance: 500, today_collection: 0, this_month_collection: 100, deletable: 1 },
    ] as FundRow[];

    const report = buildPrintReport({
      rows,
      columns: FUND_PRINT_REPORT.columns,
      visibleIds: ["name", "balance"],
      groupBy: null,
      t,
    });

    expect(report.groups[0].rows).toEqual([
      ["Cash Fund", "1,500"],
      ["Bank Asia", "500"],
    ]);
    expect(report.sums).toEqual({ balance: 2000, today_collection: 200, this_month_collection: 1000 });
  });
});

describe("Fund statement print", () => {
  // স্টেটমেন্টের সময়কাল API-র from/to হয়ে যায়, আর তারিখ মুছে দিলে আজকের দিন ধরা হয় কি না যাচাই করি।
  test("Statement period: sent as from/to; one day or no date becomes that day or today", () => {
    expect(fundStatementPrintParams({ period: "2026-12-01,2026-12-31", fund_id: "abc" })).toEqual({
      fund_id: "abc",
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(fundStatementPrintParams({ period: "2026-12-05" })).toEqual({ from: "2026-12-05", to: "2026-12-05" });

    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 2, 10));
    expect(fundStatementPrintParams({})).toEqual({ from: "2027-01-02", to: "2027-01-02" });
    vi.useRealTimers();
  });

  // প্রিন্ট ডায়ালগ স্টেটমেন্টের বর্তমান সময়কাল দিয়েই শুরু হয় কি না যাচাই করি।
  test("Print dialog: starts from the statement's own period", () => {
    expect(fundStatementPrintValues({ from: "2026-12-01", to: "2026-12-31" })).toEqual({
      period: { from: new Date(2026, 11, 1), to: new Date(2026, 11, 31) },
    });
  });

  // স্টেটমেন্টের উত্তর থেকে ফান্ডগুলোই সারি হয়, আর অন্যান্য খরচ তিন অংশের যোগফল হয় কি না যাচাই করি।
  test("Statement rows: the funds of the answer; Other out is withdraw + expense + salary", () => {
    const funds = [
      statementFund({ name: "cash fund", opening: 100, collected: 500, withdrawn: 50, expense: 30, salary: 20, closing: 500 }),
      statementFund({ name: "bank fund", opening: 0, collected: 200, expense: 10, closing: 190, proven: false }),
    ];
    const rows = FUND_STATEMENT_PRINT_REPORT.rowsOf?.({ from: "2026-12-01", to: "2026-12-31", funds, totals: {} }) ?? [];

    const report = buildPrintReport({
      rows,
      columns: FUND_STATEMENT_PRINT_REPORT.columns,
      visibleIds: ["fund", "other_out", "closing", "check"],
      groupBy: null,
      t,
    });

    expect(report.groups[0].rows).toEqual([
      ["Cash Fund", "100", "500", "fund.statement.proven"],
      ["Bank Fund", "10", "190", "fund.statement.not_proven"],
    ]);
    expect(report.sums.other_out).toBe(110);
    expect(report.sums.closing).toBe(690);
    expect(FUND_STATEMENT_PRINT_REPORT.rowsOf?.(null)).toEqual([]);
  });

  // টেবিল ছাড়া প্রিন্ট করলে স্ক্রিনের কলামগুলো টিক দেওয়া আর বাড়তি কলামগুলো বাদ থাকে কি না যাচাই করি।
  test("No list table: the statement's own columns start ticked, the extras unticked", () => {
    const settings = defaultPrintSettings(FUND_STATEMENT_PRINT_REPORT.columns, () => true);
    const ticked = settings.columns.filter((column) => column.visible).map((column) => column.id);

    expect(ticked).toEqual(["__sl", "fund", "opening", "collected", "received", "handed_over", "other_out", "closing", "check"]);
    expect(settings.orientation).toBe("landscape");
  });
});
