import { getPublicData } from "@/lib/api/api";

/** One client range of a plan. `max_clients` null: no upper limit; `monthly_price` null: not sold monthly. */
export type PublicPlanSlab = {
  min_clients: number;
  max_clients: number | null;
  monthly_price: number | null;
};

/** A plan the marketing pricing page shows (public, active company plans). */
export type PublicPlan = {
  id: string;
  name: string;
  description: string | null;
  tax_percent: number;
  slabs: PublicPlanSlab[];
};

/** A row of the comparison table the platform writes; `plan_ids` are the plans it is ticked for. */
export type PricingTableRow = {
  id: string;
  group: "feature" | "addon";
  label_en: string;
  label_bn: string;
  plan_ids: string[];
};

/** GET /v1/public/plans. */
export type PublicPricing = { plans: PublicPlan[]; rows: PricingTableRow[] };

const EMPTY: PublicPricing = { plans: [], rows: [] };

/**
 * The public plans and the comparison table, cached for a minute so a change on the platform
 * shows on the page soon after. An unreachable API gives nothing: the page then shows its
 * "ask for a price" note.
 */
export async function getPublicPricing(): Promise<PublicPricing> {
  try {
    const response = await getPublicData("/public/plans", { next: { revalidate: 60 } });
    const data = response?.data as Partial<PublicPricing> | undefined;
    return {
      plans: Array.isArray(data?.plans) ? data.plans : [],
      rows: Array.isArray(data?.rows) ? data.rows : [],
    };
  } catch {
    return EMPTY;
  }
}
