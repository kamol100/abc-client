import type { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import type { SubscriptionPrice } from "@/components/subscription/subscription-discount-type";
import type { AvailableAddon, SubscriptionAddon } from "@/components/subscription/subscription-addons";

export type BillingPeriod = "month" | "year";

export interface PlanFeature {
  id: string;
  key: string;
  name: string;
  /** What the feature covers, in a line; shown on the plan details. */
  description?: string | null;
  expired_mode?: string;
}

/** One step of a plan's price ladder, at list price (null: not sold for that period). */
export interface PlanSlabStep {
  position: number;
  min_clients: number;
  max_clients: number | null;
  prices: Partial<Record<BillingPeriod, number | null>>;
}

/** The slab after the subscriber's own, with what it would pay there (discount and tax included). */
export interface NextSlab {
  position: number;
  min_clients: number;
  max_clients: number | null;
  price: SubscriptionPrice;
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
  /** Null: its slab has no upper limit, or the plan sells no bigger slab. */
  next_slab?: NextSlab | null;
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
  /** Every slab of the plan. An older API sends none. */
  slabs?: PlanSlabStep[];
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

/** A feature the subscriber does not have, with the first plan (in the order offered) that includes it. */
export type LockedFeature = { feature: PlanFeature; plan: string };

/**
 * The features of the other plans the subscriber could move to that its own plan lacks, each
 * with the plan that unlocks it. A feature it already holds (plan or add-on) is never listed.
 */
export function lockedFeatures(mine: PlanFeature[], plans: PlanOption[]): LockedFeature[] {
  const held = new Set(mine.map((feature) => feature.key));
  const locked: LockedFeature[] = [];
  for (const plan of plans) {
    if (plan.current) continue;
    for (const feature of plan.features) {
      if (held.has(feature.key)) continue;
      held.add(feature.key);
      locked.push({ feature, plan: plan.name });
    }
  }

  return locked;
}

/**
 * Whole months a discount still runs, counting the month of `today` (a discount to 31 March seen
 * on 13 December has 4 months left). Null when it has no end; 0 once it is over.
 */
export function discountMonthsLeft(endsAt: string | null | undefined, today: Date = new Date()): number | null {
  if (!endsAt) return null;
  const [year, month] = endsAt.slice(0, 10).split("-").map(Number);
  if (!year || !month) return null;

  return Math.max(0, (year - today.getFullYear()) * 12 + (month - 1 - today.getMonth()) + 1);
}
