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

/** How many keys one "Apply all" request carries: the API applies each in its own transaction. */
export const ROLLOUT_CHUNK = 100;

/** The keys of "Apply all" in requests of ROLLOUT_CHUNK, in order. */
export function rolloutChunks(keys: string[], size = ROLLOUT_CHUNK): string[][] {
  const chunks: string[][] = [];
  for (let start = 0; start < keys.length; start += size) {
    chunks.push(keys.slice(start, start + size));
  }
  return chunks;
}

/** What an apply did, as toast text: rows the API found no longer needed a change are skipped. */
export function rolloutResultText(
  result: { applied: number; skipped: number },
  t: (key: string, options?: Record<string, unknown>) => string
): string {
  return t(result.skipped > 0 ? "subscription.rollout.result_skipped" : "subscription.rollout.result_applied", result);
}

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
