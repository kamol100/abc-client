import type { PricingTableRow, PublicPlan, PublicPlanSlab } from "@/lib/api/public-plans";

/** The plan that carries the "Most popular" badge (user's choice, 2026-12-17). Matched by name, case ignored. */
export const POPULAR_PLAN_NAME = "Premium";

export function isPopularPlan(plan: Pick<PublicPlan, "name">): boolean {
  return plan.name.trim().toLowerCase() === POPULAR_PLAN_NAME.toLowerCase();
}

export function formatBdt(amount: number): string {
  return `৳${amount.toLocaleString("en-IN")}`;
}

/** "1–500", "8,001–12,000" or "12,001+". A slab that starts at 0 reads from 1 client. */
export function slabRange(slab: PublicPlanSlab): string {
  const from = Math.max(slab.min_clients, 1).toLocaleString("en-IN");
  return slab.max_clients === null ? `${from}+` : `${from}–${slab.max_clients.toLocaleString("en-IN")}`;
}

/** The highest tax any plan adds, in percent; 0 when none does. */
export function highestTax(plans: Pick<PublicPlan, "tax_percent">[]): number {
  return plans.reduce((max, plan) => Math.max(max, Number(plan.tax_percent) || 0), 0);
}

/** A comparison row's label in the site's language. */
export function rowLabel(row: Pick<PricingTableRow, "label_en" | "label_bn">, language: string | undefined): string {
  return language?.startsWith("bn") ? row.label_bn : row.label_en;
}
