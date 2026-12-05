export type FundStatementPreset = "today" | "month" | "year";

export type FundStatementPeriod = { from: string; to: string };

const pad = (value: number): string => String(value).padStart(2, "0");

/** The local calendar day as YYYY-MM-DD (not the UTC day). */
export const toDay = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Today, the whole current month or the whole current year. */
export function statementPeriod(preset: FundStatementPreset, today: Date): FundStatementPeriod {
  const year = today.getFullYear();
  const month = today.getMonth();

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
  const presets: FundStatementPreset[] = ["today", "month", "year"];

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
