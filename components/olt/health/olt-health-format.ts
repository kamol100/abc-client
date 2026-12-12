import type { HealthLevel, HealthMetric, HealthTrendPoint, PonPortHealth, TrendMetric } from "./olt-health-type";

// Pure helpers of the OLT health page (unit-tested).

/** Status colours of the monitoring screens (monitoring-charts.tsx): green ok, amber watch, red bad, grey none. */
export const LEVEL_TEXT: Record<HealthLevel | "none", string> = {
    optimal: "text-green-600 dark:text-green-500",
    normal: "text-green-600 dark:text-green-500",
    high: "text-red-600 dark:text-red-500",
    none: "text-muted-foreground",
};

export const LEVEL_STROKE: Record<HealthLevel | "none", string> = {
    optimal: "stroke-green-600 dark:stroke-green-500",
    normal: "stroke-green-600 dark:stroke-green-500",
    high: "stroke-red-600 dark:stroke-red-500",
    none: "stroke-muted-foreground/40",
};

/** The gauge's full scale: percentages 0–100, temperatures 0–100 °C. */
export const GAUGE_MAX: Record<HealthMetric, number> = { cpu_pct: 100, memory_pct: 100, chassis_temp_c: 100 };

/** Share of the gauge arc to fill, 0–1 (0 without a value). */
export function gaugeFraction(value: number | null | undefined, max: number): number {
    if (value == null || !Number.isFinite(value) || max <= 0) return 0;
    return Math.min(1, Math.max(0, value / max));
}

/** "9%", "75.5%", "29°C"; "—" without a value. */
export function formatReading(metric: TrendMetric, value: number | null | undefined): string {
    if (value == null) return "—";
    const rounded = Math.round(value * 10) / 10;
    if (metric === "chassis_temp_c") return `${rounded}°C`;
    if (metric === "onus_online") return String(Math.round(value));
    return `${rounded}%`;
}

/** "EPON0/1" → "0/1", "GPON 0/1/0" → "0/1/0": the axis label of a port. */
export function shortPortName(name: string): string {
    const match = name.match(/(\d+(?:\/\d+)+(?::\d+)?)\s*$/);
    return match ? match[1] : name;
}

/** Registered ONUs as a share of the port's capacity, in whole percent (can pass 100 when over capacity). */
export function portUsePct(port: Pick<PonPortHealth, "onu_total" | "capacity">): number {
    return port.capacity > 0 ? Math.round((port.onu_total / port.capacity) * 100) : 0;
}

/** Bar tone of a port: red when full, amber from 80 %, green otherwise, grey when empty. */
export function portTone(port: Pick<PonPortHealth, "onu_total" | "capacity">): "full" | "busy" | "ok" | "empty" {
    if (port.onu_total === 0) return "empty";
    const pct = portUsePct(port);
    return pct >= 100 ? "full" : pct >= 80 ? "busy" : "ok";
}

/** The port types on this OLT ("GPON", "EPON", "GPON + EPON"), or null when none is known. */
export function ponTypes(ports: Pick<PonPortHealth, "type">[]): string | null {
    const types = [...new Set(ports.map((port) => port.type).filter((type): type is "GPON" | "EPON" => !!type))].sort().reverse();
    return types.length ? types.join(" + ") : null;
}

/** Round a peak up to a readable axis maximum. */
export function niceAxisMax(peak: number, floor: number): number {
    const target = Math.max(peak, floor, 1);
    const steps = [5, 10, 20, 25, 50, 64, 100, 128, 200, 250, 500, 1000, 2000, 5000, 10000, 20000];
    return steps.find((step) => target <= step) ?? Math.ceil(target / 10000) * 10000;
}

/** Axis maximum of a trend metric: percentages fixed at 100, temperature and ONUs from the data. */
export function trendAxisMax(metric: TrendMetric, points: HealthTrendPoint[], high?: number): number {
    if (metric === "cpu_pct" || metric === "memory_pct") return 100;
    const peak = Math.max(0, ...points.map((point) => (metric === "onus_online" ? point.onus_total ?? point.onus_online : point[metric]) ?? 0));
    return niceAxisMax(peak, metric === "chassis_temp_c" ? Math.max(60, (high ?? 0) + 10) : 5);
}

/**
 * Runs of consecutive points with a value: a missing value or a gap longer than 3 × the usual spacing (no poll,
 * OLT unreachable) breaks the line.
 */
export function trendRuns(points: HealthTrendPoint[], metric: TrendMetric): { at: number; value: number }[][] {
    const timed = points
        .map((point) => ({ at: Date.parse(point.at), value: point[metric] }))
        .filter((point) => Number.isFinite(point.at));
    const gaps = timed.slice(1).map((point, index) => point.at - timed[index].at).sort((a, b) => a - b);
    const usual = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;

    const runs: { at: number; value: number }[][] = [];
    let run: { at: number; value: number }[] = [];
    timed.forEach((point, index) => {
        const tooFar = index > 0 && usual > 0 && point.at - timed[index - 1].at > usual * 3;
        if (point.value == null || tooFar) {
            if (run.length) runs.push(run);
            run = [];
        }
        if (point.value != null) run.push({ at: point.at, value: point.value });
    });
    if (run.length) runs.push(run);
    return runs;
}
