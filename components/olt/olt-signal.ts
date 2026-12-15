import type { OnuSignalCounts } from "@/components/olt/olt-type";

export type OnuSignalSlice = keyof OnuSignalCounts;

/**
 * The grid card's donut and legend, in this order. Labels: `olt.grid.signal.<key>`.
 * Rules are the API's (same as the OLT page): low < company threshold ≤ near limit < threshold + 2,
 * too strong > −8 dBm, good = the rest of the online ONUs.
 */
export const ONU_SIGNAL_SLICES: { key: OnuSignalSlice; dot: string; ring: string }[] = [
    { key: "good", dot: "bg-emerald-600", ring: "stroke-emerald-600" },
    { key: "near_limit", dot: "bg-amber-400", ring: "stroke-amber-400" },
    { key: "low", dot: "bg-red-500", ring: "stroke-red-500" },
    { key: "too_strong", dot: "bg-orange-600", ring: "stroke-orange-600" },
    { key: "offline", dot: "bg-violet-500", ring: "stroke-violet-500" },
    { key: "unknown", dot: "bg-zinc-400 dark:bg-zinc-500", ring: "stroke-zinc-400 dark:stroke-zinc-500" },
];

const EMPTY: OnuSignalCounts = { good: 0, near_limit: 0, low: 0, too_strong: 0, offline: 0, unknown: 0 };

/**
 * The slices of a list row. An older API without `onus_signal` gives online as good and the rest
 * as offline, so the ring still adds up to the ONU total.
 */
export function signalCounts(row: { onus_signal?: OnuSignalCounts | null; onus_total: number; onus_online: number }): OnuSignalCounts {
    if (row.onus_signal) return { ...EMPTY, ...row.onus_signal };
    return { ...EMPTY, good: row.onus_online, offline: Math.max(0, row.onus_total - row.onus_online) };
}
