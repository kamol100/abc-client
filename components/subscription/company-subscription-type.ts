import { nullableDateOnly } from "@/lib/validations/date-fields";
import { z } from "zod";
import { noticeLockSchema } from "@/components/subscription/subscription-notice-lock";

export const SUBSCRIPTION_STATUSES = ["trialing", "active", "past_due", "canceled", "expired"] as const;

export const CompanySubscriptionRowSchema = z.object({
  id: z.string(),
  status: z.string(),
  trial_days: z.coerce.number().optional(),
  grace_days: z.coerce.number().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
  canceled_at: z.string().nullable().optional(),
  subscriber: z.enum(["company", "reseller"]).optional(),
  billing_period: z.enum(["month", "year"]).optional(),
  /** The price it was sold at; null follows the plan's list price. */
  locked_price: z.coerce.number().nullable().optional(),
  /** Today's list price for its slab and period. */
  list_price: z.coerce.number().nullable().optional(),
  auto_next_slab: z.boolean().optional(),
  /** Lock the dashboard on expiry: null follows the platform's Expired rule. */
  notice_lock_on_expiry: z.boolean().nullable().optional(),
  slab: z.object({
    position: z.coerce.number(),
    min_clients: z.coerce.number().nullable().optional(),
    max_clients: z.coerce.number().nullable().optional(),
  }).nullable().optional(),
  price: z.object({
    period: z.enum(["month", "year"]),
    full: z.coerce.number(),
    discount: z.coerce.number(),
    discount_label: z.string().nullable().optional(),
    tax: z.coerce.number(),
    tax_percent: z.coerce.number(),
    total: z.coerce.number(),
    locked: z.boolean(),
  }).optional(),
  discount: z.object({
    type: z.enum(["percent", "fixed"]),
    value: z.coerce.number(),
    duration: z.string(),
    starts_at: z.string(),
    ends_at: z.string().nullable().optional(),
  }).nullable().optional(),
  company: z.object({ id: z.string(), name: z.string() }).optional(),
  reseller: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
  addons: z.array(z.object({
    id: z.string(),
    status: z.string(),
    source: z.string(),
    price: z.coerce.number(),
    feature: z.object({ id: z.string(), key: z.string(), name: z.string() }).nullable().optional(),
  })).optional(),
  plan: z.object({
    id: z.string(),
    name: z.string(),
    audience: z.string().optional(),
    features: z.array(z.object({
      id: z.string(),
      key: z.string().optional(),
      name: z.string().optional(),
      expired_mode: z.string(),
      kind: z.string().optional(),
    })).optional(),
  }).optional(),
}).passthrough();

export type CompanySubscriptionRow = z.infer<typeof CompanySubscriptionRowSchema>;

export const CompanySubscriptionFormSchema = z.object({
  company_id: z.string().min(1, { message: "subscription.company.company_required" }),
  plan_id: z.string().min(1, { message: "subscription.company.plan_required" }),
  status: z.enum(SUBSCRIPTION_STATUSES).default("active"),
  trial_days: z.coerce.number().min(0).optional().default(0),
  grace_days: z.coerce.number().min(0).optional().default(0),
  starts_at: nullableDateOnly,
  ends_at: nullableDateOnly,
  notice_lock: noticeLockSchema,
});

/** One reseller of the chosen company on the platform's reseller subscriptions page. */
export interface ResellerSubscriptionRow {
  reseller: { id: string; name: string };
  /** Null until the platform gives the reseller a plan. */
  subscription: CompanySubscriptionRow | null;
}

/** The reseller comes from the row, so the form holds only the plan and its dates. */
export const ResellerSubscriptionFormSchema = z.object({
  plan_id: z.string().min(1, { message: "subscription.company.plan_required" }),
  status: z.enum(SUBSCRIPTION_STATUSES).default("active"),
  grace_days: z.coerce.number().min(0).optional().default(0),
  starts_at: nullableDateOnly,
  ends_at: nullableDateOnly,
  notice_lock: noticeLockSchema,
});

export type CompanySubscriptionFormInput = z.input<typeof CompanySubscriptionFormSchema>;
export type CompanySubscriptionPayload = z.output<typeof CompanySubscriptionFormSchema>;
