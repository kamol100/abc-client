import { describe, expect, test } from "vitest";
import type { TFunction } from "i18next";
import { buildPrintReport, printedColumns } from "@/components/data-table/print/print-report-build";
import {
  activePrintDatePreset,
  printDatePresetRange,
} from "@/components/data-table/print/print-date-presets";
import {
  defaultPrintSettings,
  mergePrintSettings,
} from "@/components/data-table/print/print-report-settings";
import { SERIAL_COLUMN_ID, type PrintColumn } from "@/components/data-table/print/print-report-types";
import { EXPENSE_PRINT_REPORT } from "@/components/expenses/expense-print";
import type { ExpenseRow } from "@/components/expenses/expense-type";

const t = ((key: string) => key) as unknown as TFunction;

type Row = { id: string; fund: string; note: string | null; amount: number };

const COLUMNS: PrintColumn<Row>[] = [
  { id: "id", label: "ID", listColumn: "id", value: (row) => row.id },
  { id: "fund", label: "Fund", listColumn: "fund.name", groupable: true, value: (row) => row.fund },
  { id: "note", label: "Note", wrap: true, value: (row) => row.note },
  { id: "amount", label: "Amount", listColumn: "amount", money: true, value: (row) => row.amount },
];

const ROWS: Row[] = [
  { id: "E1", fund: "Cash", note: null, amount: 1000 },
  { id: "E2", fund: "Bank", note: "Rent", amount: 25000 },
  { id: "E3", fund: "Cash", note: "Tea", amount: 500.5 },
];

describe("List print report", () => {
  // টিক দেওয়া কলাম বেছে নেওয়া ক্রমে ছাপা হয়, খালি ঘরে ড্যাশ, টাকা ফরম্যাট ও মোট ঠিক আছে কি না যাচাই করি।
  test("Report rows: print the ticked columns in the chosen order, with serial numbers and a total", () => {
    const report = buildPrintReport({
      rows: ROWS,
      columns: COLUMNS,
      visibleIds: [SERIAL_COLUMN_ID, "amount", "id", "note"],
      groupBy: null,
      t,
    });

    expect(report.columns.map((column) => column.id)).toEqual([SERIAL_COLUMN_ID, "amount", "id", "note"]);
    expect(report.groups).toHaveLength(1);
    expect(report.groups[0].label).toBeNull();
    expect(report.groups[0].rows).toEqual([
      ["1", "1,000", "E1", "—"],
      ["2", "25,000", "E2", "Rent"],
      ["3", "500.5", "E3", "Tea"],
    ]);
    expect(report.sums.amount).toBe(26500.5);
    expect(report.rowCount).toBe(3);
  });

  // গ্রুপ করলে প্রতিটি গ্রুপের আলাদা উপমোট হয় এবং ক্রমিক নম্বর ছাপার ক্রমে চলতে থাকে কি না যাচাই করি।
  test("Group by Fund: one group per fund with its subtotal, serial numbers run on in print order", () => {
    const report = buildPrintReport({
      rows: ROWS,
      columns: COLUMNS,
      visibleIds: [SERIAL_COLUMN_ID, "id"],
      groupBy: "fund",
      t,
    });

    expect(report.groups.map((group) => group.label)).toEqual(["Cash", "Bank"]);
    expect(report.groups[0].rows).toEqual([["1", "E1"], ["2", "E3"]]);
    expect(report.groups[1].rows).toEqual([["3", "E2"]]);
    expect(report.groups[0].sums.amount).toBe(1500.5);
    expect(report.groups[1].sums.amount).toBe(25000);
    expect(report.sums.amount).toBe(26500.5);
  });

  // টাকার কলাম ডানে এবং সাধারণ কলাম বামে সাজে, অজানা কলাম বাদ যায় কি না যাচাই করি।
  test("Printed columns: money aligns right, unknown ids are dropped", () => {
    const columns = printedColumns(COLUMNS, ["amount", "missing", "id"]);

    expect(columns.map((column) => [column.id, column.align])).toEqual([
      ["amount", "right"],
      ["id", "left"],
    ]);
  });

  // প্রথমবার তালিকায় দেখানো কলাম টিক থাকে, অতিরিক্ত কলাম টিক ছাড়া থাকে কি না যাচাই করি।
  test("First print: columns follow the list table, extras start unticked", () => {
    const settings = defaultPrintSettings(COLUMNS, (listColumn) => listColumn !== "fund.name");

    expect(settings.columns).toEqual([
      { id: SERIAL_COLUMN_ID, visible: true },
      { id: "id", visible: true },
      { id: "fund", visible: false },
      { id: "note", visible: false },
      { id: "amount", visible: true },
    ]);
    expect(settings.orientation).toBe("portrait");
    expect(settings.groupBy).toBeNull();
  });

  // সংরক্ষিত ক্রম ও টিক বজায় থাকে, নতুন কলাম শেষে যোগ হয়, মুছে যাওয়া কলাম ও ভুল গ্রুপ বাদ যায় কি না যাচাই করি।
  test("Saved settings: keep the saved order and ticks, add new columns at the end, drop removed ones", () => {
    const defaults = defaultPrintSettings(COLUMNS, () => true);
    const merged = mergePrintSettings(
      {
        columns: [
          { id: "amount", visible: true },
          { id: "gone", visible: true },
          { id: "id", visible: false },
        ],
        orientation: "landscape",
        groupBy: "note",
        showSignatures: true,
      },
      defaults,
      COLUMNS,
    );

    expect(merged.columns.map((column) => `${column.id}:${column.visible}`)).toEqual([
      "amount:true",
      "id:false",
      `${SERIAL_COLUMN_ID}:true`,
      "fund:true",
      "note:false",
    ]);
    expect(merged.orientation).toBe("landscape");
    expect(merged.groupBy).toBeNull();
    expect(merged.showSignatures).toBe(true);
    expect(merged.showTotals).toBe(true);
  });

  // নষ্ট সংরক্ষিত মান পেলে ডিফল্ট সেটিং ব্যবহার হয় কি না যাচাই করি।
  test("Saved settings: unreadable data falls back to the defaults", () => {
    const defaults = defaultPrintSettings(COLUMNS, () => true);

    expect(mergePrintSettings("broken", defaults, COLUMNS)).toEqual(defaults);
  });

  // আজ, এই মাস, গত মাস ও এই বছরের তারিখ সঠিক হয় এবং ফিল্টারের মান থেকে সক্রিয় বোতাম চেনা যায় কি না যাচাই করি।
  test("Date presets: each button sets the right dates and is shown as chosen", () => {
    const now = new Date(2027, 0, 2, 15, 30);

    expect(printDatePresetRange("today", now)).toEqual({ from: new Date(2027, 0, 2), to: new Date(2027, 0, 2) });
    expect(printDatePresetRange("this_month", now)).toEqual({ from: new Date(2027, 0, 1), to: new Date(2027, 0, 31) });
    expect(printDatePresetRange("last_month", now)).toEqual({ from: new Date(2026, 11, 1), to: new Date(2026, 11, 31) });
    expect(printDatePresetRange("this_year", now)).toEqual({ from: new Date(2027, 0, 1), to: new Date(2027, 11, 31) });

    expect(activePrintDatePreset({ from: new Date(2026, 11, 1), to: new Date(2026, 11, 31) }, now)).toBe("last_month");
    expect(activePrintDatePreset({ from: new Date(2026, 11, 5), to: new Date(2026, 11, 31) }, now)).toBeNull();
    expect(activePrintDatePreset(null, now)).toBeNull();
  });

  // খরচের প্রিন্টে বিক্রেতা ও নোট অতিরিক্ত কলাম, স্ট্যাটাস অনুবাদিত লেখা এবং পরিমাণ টাকার কলাম হয় কি না যাচাই করি।
  test("Expense print: vendor and note are extras, status prints as text, amount is the money column", () => {
    const extras = EXPENSE_PRINT_REPORT.columns.filter((column) => !column.listColumn).map((column) => column.id);
    expect(extras).toEqual(["vendor", "note"]);

    const row = { id: 1, amount: 700, status: "declined", vendor: { id: 2, name: "Tech Point" } } as ExpenseRow;
    const report = buildPrintReport({
      rows: [row],
      columns: EXPENSE_PRINT_REPORT.columns,
      visibleIds: ["status", "vendor", "amount"],
      groupBy: null,
      t,
    });

    expect(report.groups[0].rows[0]).toEqual(["expense.declined", "Tech Point", "700"]);
    expect(report.sums.amount).toBe(700);
  });
});
