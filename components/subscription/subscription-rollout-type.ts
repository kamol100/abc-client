import type { BillingPeriod } from "@/components/subscription/my-subscription-type";

/** What a rollout row asks for (SubscriptionRollout on the API). */
export type RolloutKind = "assign" | "slab" | "price" | "contact" | "not_sold" | "no_plan";

export const ROLLOUT_KINDS: RolloutKind[] = ["assign", "slab", "price", "contact", "not_sold", "no_plan"];

export type RolloutSlab = { position: number; min_clients: number; max_clients: number | null };

export type RolloutRow = {
  key: string;
  kind: RolloutKind;
  applicable: boolean;
  audience: "company" | "reseller";
  company: { id: number; name: string };
  reseller: { id: number; name: string } | null;
  clients: number;
  plan: { id: string; name: string } | null;
  billing_period: BillingPeriod | null;
  slab: RolloutSlab | null;
  price: number | null;
  new_plan: { id: string; name: string } | null;
  new_slab: RolloutSlab | null;
  new_price: number | null;
  legacy: string[];
};

export type RolloutPayload = {
  rows: RolloutRow[];
  summary: Record<RolloutKind, number>;
};

export type RolloutApplyResult = { applied: string[]; skipped: string[] };

/** The keys "Apply all" sends: every row the API can carry out. */
export function applicableKeys(rows: RolloutRow[]): string[] {
  return rows.filter((row) => row.applicable).map((row) => row.key);
}

/** "Slab 2 · 501–1,000" or "Slab 3 · 1,001+". */
export function slabText(slab: RolloutSlab | null): { position: number; range: string } | null {
  if (!slab) return null;
  const from = slab.min_clients.toLocaleString();
  return {
    position: slab.position,
    range: slab.max_clients === null ? `${from}+` : `${from}–${slab.max_clients.toLocaleString()}`,
  };
}
