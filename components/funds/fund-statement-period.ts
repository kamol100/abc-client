export type FundStatementPreset = "today" | "yesterday" | "last7" | "month" | "year";

export type FundStatementPeriod = { from: string; to: string };

const pad = (value: number): string => String(value).padStart(2, "0");

/** The local calendar day as YYYY-MM-DD (not the UTC day). */
export const toDay = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** A YYYY-MM-DD day as a local date (midnight), not UTC. */
export const fromDay = (day: string): Date => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

const addDays = (day: string, days: number): string => {
  const date = fromDay(day);
  date.setDate(date.getDate() + days);
  return toDay(date);
};

/** Today, yesterday, the last 7 days, the whole current month or the whole current year. */
export function statementPeriod(preset: FundStatementPreset, today: Date): FundStatementPeriod {
  const year = today.getFullYear();
  const month = today.getMonth();

  if (preset === "yesterday") {
    const day = addDays(toDay(today), -1);
    return { from: day, to: day };
  }
  if (preset === "last7") {
    return { from: addDays(toDay(today), -6), to: toDay(today) };
  }

  if (preset === "month") {
    return { from: toDay(new Date(year, month, 1)), to: toDay(new Date(year, month + 1, 0)) };
  }
  if (preset === "year") {
    return { from: `${year}-01-01`, to: `${year}-12-31` };
  }

  return { from: toDay(today), to: toDay(today) };
}

/** Which preset the period is, if any (to mark its button). */
export function matchingPreset(period: FundStatementPeriod, today: Date): FundStatementPreset | null {
  const presets: FundStatementPreset[] = ["today", "yesterday", "last7", "month", "year"];

  return (
    presets.find((preset) => {
      const candidate = statementPeriod(preset, today);
      return candidate.from === period.from && candidate.to === period.to;
    }) ?? null
  );
}

/** Both days set and in order; the API refuses anything else. */
export const isValidPeriod = (period: FundStatementPeriod): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(period.from) && /^\d{4}-\d{2}-\d{2}$/.test(period.to) && period.from <= period.to;

/** The period is one whole calendar month. */
const isWholeMonth = (period: FundStatementPeriod): boolean => {
  const from = fromDay(period.from);
  const to = fromDay(period.to);
  return (
    from.getDate() === 1 &&
    from.getFullYear() === to.getFullYear() &&
    from.getMonth() === to.getMonth() &&
    toDay(new Date(to.getFullYear(), to.getMonth() + 1, 0)) === period.to
  );
};

/**
 * The period before (-1) or after (+1) this one, of the same length: the day
 * before a day, the month before a whole month, the 7 days before 7 days.
 */
export function shiftPeriod(period: FundStatementPeriod, direction: -1 | 1): FundStatementPeriod {
  if (isWholeMonth(period)) {
    const from = fromDay(period.from);
    const first = new Date(from.getFullYear(), from.getMonth() + direction, 1);
    return { from: toDay(first), to: toDay(new Date(first.getFullYear(), first.getMonth() + 1, 0)) };
  }

  const days = Math.round((fromDay(period.to).getTime() - fromDay(period.from).getTime()) / 86_400_000) + 1;
  return { from: addDays(period.from, days * direction), to: addDays(period.to, days * direction) };
}
