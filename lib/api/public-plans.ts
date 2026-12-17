import { getPublicData } from "@/lib/api/api";

/** One client range of a plan. `max_clients` null: no upper limit; `monthly_price` null: not sold monthly. */
export type PublicPlanSlab = {
  min_clients: number;
  max_clients: number | null;
  monthly_price: number | null;
};

/** A plan the marketing pricing page shows: GET /v1/public/plans (public, active company plans). */
export type PublicPlan = {
  id: string;
  name: string;
  description: string | null;
  tax_percent: number;
  slabs: PublicPlanSlab[];
  features: { key: string; name: string }[];
};

/**
 * The public plans, cached for a minute so a plan edited in the backend shows on the page soon
 * after. An unreachable API gives no plans: the page then shows its "ask for a price" note.
 */
export async function getPublicPlans(): Promise<PublicPlan[]> {
  try {
    const response = await getPublicData("/public/plans", { next: { revalidate: 60 } });
    return Array.isArray(response?.data) ? (response.data as PublicPlan[]) : [];
  } catch {
    return [];
  }
}
