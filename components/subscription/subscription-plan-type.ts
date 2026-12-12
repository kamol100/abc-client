import { z } from "zod";

export const PlanSlabSchema = z.object({
  position: z.coerce.number().optional(),
  min_clients: z.coerce.number().optional(),
  max_clients: z.coerce.number().nullable().optional(),
  monthly_price: z.coerce.number(),
  yearly_price: z.coerce.number().nullable().optional(),
  /** The yearly price the platform typed; null when it follows yearly_mode. */
  yearly_price_set: z.coerce.number().nullable().optional(),
});

export type PlanSlab = z.infer<typeof PlanSlabSchema>;

export const SubscriptionPlanRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  audience: z.string().optional(),
  visibility: z.enum(["public", "private"]).optional(),
  is_default: z.boolean().optional(),
  grace_days: z.coerce.number().optional(),
  trial_days: z.coerce.number().optional(),
  tax_percent: z.coerce.number().optional(),
  yearly_mode: z.enum(["ten_months", "manual", "none"]).optional(),
  sort_order: z.coerce.number().optional(),
  description: z.string().nullable().optional(),
  highlights: z.array(z.string()).optional(),
  price: z.coerce.number(),
  billing_interval: z.string(),
  min_clients: z.coerce.number().optional(),
  max_clients: z.coerce.number().optional(),
  is_active: z.boolean().optional(),
  slabs: z.array(PlanSlabSchema).optional(),
  after_last_slab: z.enum(["unlimited", "contact"]).optional(),
  limits: z.record(z.string(), z.number().nullable()).optional(),
  audience_subscribers: z.array(z.object({ type: z.string(), id: z.string(), name: z.string() })).optional(),
  features: z.array(z.object({
    id: z.string(),
    key: z.string(),
    name: z.string(),
    expired_mode: z.string(),
    kind: z.string().optional(),
  })).optional(),
}).passthrough();

export type SubscriptionPlanRow = z.infer<typeof SubscriptionPlanRowSchema>;

/** An empty number input means "no value": no upper limit, no yearly price of its own, no limit. */
const optionalCount = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.coerce.number().int().min(0).nullable()
);

export const PLAN_LIMIT_METRICS = ["staff", "routers", "olts"] as const;

export const SubscriptionPlanFormSchema = z.object({
  name: z.string().min(1, { message: "subscription.plan.name_required" }),
  audience: z.enum(["company", "reseller"]).optional().default("company"),
  visibility: z.enum(["public", "private"]).optional().default("public"),
  description: z.string().nullable().optional().default(""),
  highlights: z.array(z.object({ text: z.string().max(120) })).max(5).optional().default([]),
  audience_companies: z.array(z.string()).nullable().optional().default([]),
  audience_resellers: z.array(z.string()).nullable().optional().default([]),
  billing_interval: z.enum(["month", "year"]).optional().default("month"),
  yearly_mode: z.enum(["ten_months", "manual", "none"]).optional().default("ten_months"),
  slabs: z
    .array(z.object({
      max_clients: optionalCount,
      monthly_price: z.coerce.number().int().min(0, { message: "subscription.plan.price_required" }),
      yearly_price: optionalCount,
    }))
    .min(1)
    .superRefine((slabs, ctx) => {
      // Rising limits, and only the last slab may have no upper limit.
      slabs.forEach((slab, index) => {
        const last = index === slabs.length - 1;
        if (!last && slab.max_clients === null) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, "max_clients"], message: "subscription.plan.slab.limit_required" });
        }
        const previous = index > 0 ? slabs[index - 1].max_clients : null;
        if (previous !== null && slab.max_clients !== null && slab.max_clients <= previous) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, "max_clients"], message: "subscription.plan.slab.limit_rising" });
        }
      });
    }),
  tax_percent: z.coerce.number().min(0).max(100).optional().default(0),
  trial_days: z.coerce.number().int().min(0).max(365).optional().default(0),
  grace_days: z.coerce.number().int().min(0).max(365).optional().default(0),
  limit_staff: optionalCount,
  limit_routers: optionalCount,
  limit_olts: optionalCount,
  sort_order: z.coerce.number().int().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
  is_default: z.boolean().optional().default(false),
});

export type SubscriptionPlanFormInput = z.input<typeof SubscriptionPlanFormSchema>;
export type SubscriptionPlanFormValues = z.output<typeof SubscriptionPlanFormSchema>;
