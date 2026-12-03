/** Same rule as the API (ResellerClientRecharge): a month is 30 days, money is rounded to 2 decimals. */
export const DAYS_PER_MONTH = 30;
export const DAY_CHOICES = [1, 3, 7, 15, 30] as const;
export const DEFAULT_DAYS = 1;
export const MAX_DAYS = 3650;

const round = (value: number): number => Math.round(value * 100) / 100;

/** What `days` of a package cost at this monthly price; 0 when the price is not set. */
export function priceForDays(monthlyPrice: number, days: number): number {
    if (!(monthlyPrice > 0) || !(days > 0)) return 0;
    return round((monthlyPrice / DAYS_PER_MONTH) * days);
}

/** The days typed in the "Other" box, or null when they are not a usable number. */
export function parseDays(value: string): number | null {
    const days = Number(value.trim());
    return Number.isFinite(days) && days > 0 && days <= MAX_DAYS ? days : null;
}

/** "2026-12-30" from a "YYYY-MM-DD" end date (or today, when it has passed) plus `days`. */
export function nextEndDate(current: string | null, today: string, days: number): string {
    const base = current && current >= today ? current : today;
    const date = new Date(`${base}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + Math.floor(days));
    return date.toISOString().slice(0, 10);
}

/** Whole days from `today` to `date` (negative when it has passed). */
export function daysUntil(date: string, today: string): number {
    const ms = new Date(`${date}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime();
    return Math.round(ms / 86_400_000);
}
