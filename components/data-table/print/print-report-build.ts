import type { TFunction } from "i18next";
import { formatMoney } from "@/lib/helper/helper";
import {
  SERIAL_COLUMN_ID,
  type PrintAlign,
  type PrintColumn,
} from "@/components/data-table/print/print-report-types";

/** A printed column: a config column, or the serial number. */
export type PrintedColumn = {
  id: string;
  label: string;
  align: PrintAlign;
  wrap: boolean;
  money: boolean;
};

export type PrintedGroup = {
  /** The group's name; null when the report is not grouped. */
  label: string | null;
  rows: string[][];
  /** Money column id → sum of this group. */
  sums: Record<string, number>;
};

export type PrintedReport = {
  columns: PrintedColumn[];
  groups: PrintedGroup[];
  /** Money column id → sum of every row. */
  sums: Record<string, number>;
  rowCount: number;
};

function toNumber(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function cellText(value: unknown, money: boolean): string {
  // A money value of null is left blank on purpose (e.g. the other side of Received / Paid).
  if (money) return value === null ? "" : formatMoney(toNumber(value));
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

/** The columns as they print, in the chosen order, from the ids that are ticked. */
export function printedColumns<TRow>(
  columns: PrintColumn<TRow>[],
  visibleIds: string[],
): PrintedColumn[] {
  return visibleIds.flatMap((id): PrintedColumn[] => {
    if (id === SERIAL_COLUMN_ID) {
      return [{ id, label: "data_table.print.serial", align: "center", wrap: false, money: false }];
    }
    const column = columns.find((item) => item.id === id);
    if (!column) return [];
    const money = column.money === true;
    return [{
      id,
      label: column.label,
      align: column.align ?? (money ? "right" : "left"),
      wrap: column.wrap === true,
      money,
    }];
  });
}

/**
 * The report's rows, cut into groups when `groupBy` names a column. Groups keep the order in
 * which their first row came (the API's order, oldest first); the serial number runs on
 * across groups. Sums cover every money column the config has, printed or not.
 */
export function buildPrintReport<TRow>({
  rows,
  columns,
  visibleIds,
  groupBy,
  t,
}: {
  rows: TRow[];
  columns: PrintColumn<TRow>[];
  visibleIds: string[];
  groupBy: string | null;
  t: TFunction;
}): PrintedReport {
  const printed = printedColumns(columns, visibleIds);
  const moneyColumns = columns.filter((column) => column.money === true);
  const groupColumn = groupBy ? columns.find((column) => column.id === groupBy) ?? null : null;

  const emptySums = () => Object.fromEntries(moneyColumns.map((column) => [column.id, 0]));
  const sums: Record<string, number> = emptySums();
  const groups = new Map<string, PrintedGroup>();

  rows.forEach((row, index) => {
    const label = groupColumn ? cellText(groupColumn.value(row, t), false) : null;
    const key = label ?? "";
    let group = groups.get(key);
    if (!group) {
      group = { label, rows: [], sums: emptySums() };
      groups.set(key, group);
    }

    group.rows.push(
      printed.map((column) => {
        if (column.id === SERIAL_COLUMN_ID) return String(index + 1);
        const source = columns.find((item) => item.id === column.id);
        return cellText(source?.value(row, t), column.money);
      }),
    );

    for (const column of moneyColumns) {
      const amount = toNumber(column.value(row, t));
      group.sums[column.id] += amount;
      sums[column.id] += amount;
    }
  });

  // Serial numbers follow the rows' order, so with groups they are renumbered in print order.
  const ordered = [...groups.values()];
  if (groupColumn) {
    const serialIndex = printed.findIndex((column) => column.id === SERIAL_COLUMN_ID);
    if (serialIndex >= 0) {
      let serial = 0;
      for (const group of ordered) {
        for (const cells of group.rows) {
          serial += 1;
          cells[serialIndex] = String(serial);
        }
      }
    }
  }

  return { columns: printed, groups: ordered, sums, rowCount: rows.length };
}
