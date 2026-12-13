import type { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import type { SubscriptionPrice } from "@/components/subscription/subscription-discount-type";
import type { AvailableAddon, SubscriptionAddon } from "@/components/subscription/subscription-addons";

export type BillingPeriod = "month" | "year";

export interface PlanFeature {
  id: string;
  key: string;
  name: string;
  expired_mode?: string;
}

/** A pending plan change from `pendingFor` (my-subscription and my-subscription/plans). */
export interface PendingPlanChange {
  id: string;
  plan: { id: string | null; name: string | null };
  billing_period: BillingPeriod;
  effective_on: string | null;
  /** The upgrade's unpaid invoice (uuid), for the pay dialog. */
  invoice_id: string | null;
}

export interface PlanChanges {
  upgrade: PendingPlanChange | null;
  scheduled: PendingPlanChange | null;
  trial: { plan: { id: string | null; name: string | null }; starts_at: string; ends_at: string } | null;
  trial_used: boolean;
}

export interface MySubscriptionSummary {
  status: string;
  state: string;
  plan_name: string;
  plan_id?: string;
  ends_at: string | null;
  billing_period?: BillingPeriod;
  slab?: { position: number; max_clients: number | null } | null;
  auto_next_slab?: boolean;
  warned_percent?: number;
  trial?: { plan_name: string; ends_at: string } | null;
}

/** GET my-subscription */
export interface MySubscriptionPayload {
  subscription?: CompanySubscriptionRow | null;
  summary: MySubscriptionSummary | null;
  features: PlanFeature[];
  addons?: SubscriptionAddon[];
  available_addons?: AvailableAddon[];
  can_manage?: boolean;
  usage?: { clients: number; limit: number | null } | null;
  changes?: PlanChanges | null;
}

/** "upgrade" now, "change" at renewal, "contact" the platform, or the "current" plan. */
export type PlanMove = "current" | "upgrade" | "change" | "contact";

/** One plan the subscriber can move to, priced for its own client count (my-subscription/plans). */
export interface PlanOption {
  id: string;
  name: string;
  description?: string | null;
  highlights: string[];
  current: boolean;
  move: PlanMove;
  slab: { position: number; min_clients: number | null; max_clients: number | null } | null;
  prices: Partial<Record<BillingPeriod, SubscriptionPrice | null>>;
  /** Days of the free trial still open to the subscriber on this plan; 0 when none. */
  trial_days: number;
  features: PlanFeature[];
  /** Features of the current plan this one lacks (not held as add-ons). */
  loses: PlanFeature[];
}

export interface MyPlansPayload {
  plans: PlanOption[];
  changes: PlanChanges;
}

/** GET my-subscription/upgrade/preview */
export interface UpgradeQuote {
  plan: { id: string; name: string };
  billing_period: BillingPeriod;
  slab: { position: number; max_clients: number | null };
  current: number;
  new: number;
  difference: number;
  /** What the upgrade invoice will be: the difference for the rest of the paid period. */
  charge: number;
  paid_until: string | null;
  loses: PlanFeature[];
}

/**
 * What the subscriber can do with a plan on the period shown: upgrade now only on its own
 * period (the API refuses others), otherwise a change at renewal.
 */
export function planAction(option: PlanOption, period: BillingPeriod, currentPeriod: BillingPeriod): PlanMove | "period" {
  if (option.current) {
    // Its own plan on another period, only when the plan is sold for that period.
    return period === currentPeriod || !option.prices[period] ? "current" : "period";
  }
  if (option.move === "contact") return "contact";
  if (!option.prices[period]) return "contact";
  if (option.move === "upgrade" && period === currentPeriod) return "upgrade";

  return "change";
}
