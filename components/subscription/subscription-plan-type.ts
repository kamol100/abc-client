import { z } from "zod";

export const SubscriptionPlanRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  audience: z.string().optional(),
  is_default: z.boolean().optional(),
  grace_days: z.coerce.number().optional(),
  description: z.string().nullable().optional(),
  price: z.coerce.number(),
  billing_interval: z.string(),
  min_clients: z.coerce.number().optional(),
  max_clients: z.coerce.number().optional(),
  is_active: z.boolean().optional(),
  features: z.array(z.object({
    id: z.string(),
    key: z.string(),
    name: z.string(),
    expired_mode: z.string(),
    is_addon: z.boolean().optional(),
    price: z.coerce.number().optional(),
    discount_percent: z.coerce.number().optional(),
    discount_months: z.coerce.number().optional(),
    trial_days: z.coerce.number().optional(),
  })).optional(),
}).passthrough();

export type SubscriptionPlanRow = z.infer<typeof SubscriptionPlanRowSchema>;

export const SubscriptionPlanFormSchema = z.object({
  name: z.string().min(1, { message: "subscription.plan.name_required" }),
  description: z.string().optional().default(""),
  price: z.coerce.number().min(0, { message: "subscription.plan.price_required" }),
  billing_interval: z.enum(["month", "year"]),
  min_clients: z.coerce.number().min(0).optional().default(0),
  max_clients: z.coerce.number().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
  audience: z.enum(["company", "reseller"]).optional().default("company"),
  grace_days: z.coerce.number().min(0).optional().default(0),
  is_default: z.boolean().optional().default(false),
});

export type SubscriptionPlanFormInput = z.input<typeof SubscriptionPlanFormSchema>;
