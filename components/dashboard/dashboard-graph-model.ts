import type { DashboardGraph } from "@/components/dashboard/dashboard-type";
import { toNumber } from "@/lib/helper/helper";

export type BilledCollectedMonth = {
  month: string;
  /** What that month's bills come to after discount: collected + still due. */
  billed: number;
  collected: number;
  due: number;
  /** Collected as a share of billed, 0 to 100; null for a month with no bills. */
  rate: number | null;
  /** Heights as a share of the tallest bar, 0 to 100 (collected + due = the bar). */
  collectedShare: number;
  dueShare: number;
};

export type BilledCollected = {
  months: BilledCollectedMonth[];
  billed: number;
  collected: number;
  due: number;
  rate: number | null;
  /** False when the year has no bills at all. */
  hasData: boolean;
};

/* The API names its series in English; older answers are matched by position. */
const seriesOf = (graph: DashboardGraph, name: string, position: number): number[] => {
  const series = graph.series.find((item) => item.name.toLowerCase() === name) ?? graph.series[position];
  return graph.months.map((_, index) => Math.max(0, toNumber(series?.data[index])));
};

const rateOf = (collected: number, billed: number): number | null =>
  billed > 0 ? Math.round((collected / billed) * 100) : null;

/**
 * The dashboard graph as one bar per month: what was billed in the month, split
 * into what is collected and what is still due. Billed is collected + due, so
 * the two parts always make up the whole bar.
 */
export function buildBilledCollected(graph: DashboardGraph): BilledCollected {
  const paid = seriesOf(graph, "paid", 1);
  const due = seriesOf(graph, "due", 2);
  const rows = graph.months.map((month, index) => ({
    month,
    collected: paid[index],
    due: due[index],
    billed: paid[index] + due[index],
  }));
  const tallest = Math.max(0, ...rows.map((row) => row.billed));
  const share = (value: number) => (tallest > 0 ? (value / tallest) * 100 : 0);
  const total = (key: "billed" | "collected" | "due") => rows.reduce((sum, row) => sum + row[key], 0);
  const billed = total("billed");
  const collected = total("collected");

  return {
    months: rows.map((row) => ({
      ...row,
      rate: rateOf(row.collected, row.billed),
      collectedShare: share(row.collected),
      dueShare: share(row.due),
    })),
    billed,
    collected,
    due: total("due"),
    rate: rateOf(collected, billed),
    hasData: billed > 0,
  };
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 });

/** A short amount for under a bar: 1.35M, 940K. */
export const formatCompactAmount = (value: number): string => compact.format(value);
