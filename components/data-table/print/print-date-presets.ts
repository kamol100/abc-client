import {
  endOfMonth,
  endOfYear,
  isSameDay,
  startOfMonth,
  startOfYear,
  subMonths,
} from "date-fns";

export type PrintDatePresetId = "today" | "this_month" | "last_month" | "this_year";

export type PrintDateRange = { from: Date; to: Date };

export const PRINT_DATE_PRESETS: PrintDatePresetId[] = ["today", "this_month", "last_month", "this_year"];

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** The dates a preset button puts in the date filter, as the calendar holds them (local midnight). */
export function printDatePresetRange(preset: PrintDatePresetId, now: Date = new Date()): PrintDateRange {
  const today = startOfDay(now);
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "this_month":
      return { from: startOfMonth(today), to: startOfDay(endOfMonth(today)) };
    case "last_month": {
      const last = subMonths(today, 1);
      return { from: startOfMonth(last), to: startOfDay(endOfMonth(last)) };
    }
    case "this_year":
      return { from: startOfYear(today), to: startOfDay(endOfYear(today)) };
  }
}

function readRange(value: unknown): { from: Date | null; to: Date | null } {
  if (typeof value !== "object" || value === null) return { from: null, to: null };
  const { from, to } = value as { from?: unknown; to?: unknown };
  return {
    from: from instanceof Date ? from : null,
    to: to instanceof Date ? to : null,
  };
}

/** The preset the date filter holds now, or null (custom dates or none). */
export function activePrintDatePreset(value: unknown, now: Date = new Date()): PrintDatePresetId | null {
  const { from, to } = readRange(value);
  if (!from) return null;
  const end = to ?? from;
  return (
    PRINT_DATE_PRESETS.find((preset) => {
      const range = printDatePresetRange(preset, now);
      return isSameDay(range.from, from) && isSameDay(range.to, end);
    }) ?? null
  );
}

/** The date filter's from/to, or null when it is empty. */
export function printDateRangeOf(value: unknown): { from: Date; to: Date } | null {
  const { from, to } = readRange(value);
  if (!from) return null;
  return { from, to: to ?? from };
}
