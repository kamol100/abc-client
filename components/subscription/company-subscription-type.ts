import { nullableDateOnly } from "@/lib/validations/date-fields";
import { z } from "zod";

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
      is_addon: z.boolean().optional(),
      price: z.coerce.number().optional(),
      discount_percent: z.coerce.number().optional(),
      discount_months: z.coerce.number().optional(),
      trial_days: z.coerce.number().optional(),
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
});

export type CompanySubscriptionFormInput = z.input<typeof CompanySubscriptionFormSchema>;
export type CompanySubscriptionPayload = z.output<typeof CompanySubscriptionFormSchema>;
