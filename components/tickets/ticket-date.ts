import { format } from "date-fns";

/** "30 Nov 2026, 09:12" for an API timestamp; the value as sent when it cannot be read. */
export function formatTicketTime(value: string | null | undefined): string {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : format(date, "dd MMM yyyy, HH:mm");
}

/** Two letters for an avatar: "Rahim Uddin" → "RU". */
export function initialsOf(name: string | null | undefined): string {
    const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    const letters = parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]}${parts[parts.length - 1][0]}`;
    return letters.toUpperCase();
}
