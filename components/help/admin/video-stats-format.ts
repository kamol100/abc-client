type Translate = (key: string, values?: Record<string, number>) => string;

/** Seconds as "2h 5m", "4m 30s" or "45s" (translated units), for watch times. */
export function formatWatchTime(seconds: number, t: Translate): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours > 0) return t("help.stats.time.hours_minutes", { hours, minutes });
  if (minutes > 0) return t("help.stats.time.minutes_seconds", { minutes, seconds: rest });
  return t("help.stats.time.seconds", { seconds: rest });
}
