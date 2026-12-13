import { z } from "zod";

export const PlanSlabSchema = z.object({
  position: z.coerce.number().optional(),
  min_clients: z.coerce.number().optional(),
  max_clients: z.coerce.number().nullable().optional(),
  /** Null: the plan is not sold by the month (a plan billed only by the year). */
  monthly_price: z.coerce.number().nullable(),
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

/**
 * An empty number input means "no value": no upper limit, no price for that period, no limit.
 * An empty price is never ৳0: a free plan has 0 typed in.
 */
const optionalCount = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.coerce.number().int().min(0).nullable()
);

/** A slab's client limit: empty for no upper limit, else at least 1 (as the API requires). */
const slabLimit = z.preprocess(
  (value) => (value === "" || value === undefined ? null : value),
  z.coerce.number().int().min(1, { message: "subscription.plan.slab.limit_min" }).nullable()
);

export const PLAN_LIMIT_METRICS = ["staff", "routers", "olts"] as const;

/** The highlight lines typed in the editor: one per line, blank lines dropped. */
export const planHighlightLines = (text: string | null | undefined): string[] =>
  (text ?? "").split("\n").map((line) => line.trim()).filter((line) => line !== "");

/**
 * "No upper limit" after the last slab: the last slab's limit is not shown in the editor, so
 * whatever it still holds is dropped before the slabs are checked.
 */
function openLastSlab(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  const plan = value as { after_last_slab?: unknown; slabs?: unknown };
  if (plan.after_last_slab !== "unlimited" || !Array.isArray(plan.slabs) || plan.slabs.length === 0) {
    return value;
  }
  const last = plan.slabs.length - 1;
  const slabs = plan.slabs.map((slab: unknown, index: number) =>
    index === last && slab !== null && typeof slab === "object" ? { ...slab, max_clients: "" } : slab
  );

  return { ...plan, slabs };
}

const PlanFormObject = z.object({
  name: z.string().min(1, { message: "subscription.plan.name_required" }),
  audience: z.enum(["company", "reseller"]).optional().default("company"),
  visibility: z.enum(["public", "private"]).optional().default("public"),
  description: z.string().nullable().optional().default(""),
  /** One highlight per line. */
  highlights: z.string().nullable().optional().default("").superRefine((text, ctx) => {
    const lines = planHighlightLines(text);
    if (lines.length > 5) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "subscription.plan.editor.highlights_max" });
    }
    if (lines.some((line) => line.length > 120)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "subscription.plan.editor.highlights_long" });
    }
  }),
  audience_companies: z.array(z.string()).nullable().optional().default([]),
  audience_resellers: z.array(z.string()).nullable().optional().default([]),
  billing_interval: z.enum(["month", "year"]).optional().default("month"),
  yearly_mode: z.enum(["ten_months", "manual", "none"]).optional().default("ten_months"),
  /** What a customer past the last slab gets: no limit, or a stop with "Contact us". */
  after_last_slab: z.enum(["unlimited", "contact"]).optional(),
  slabs: z
    .array(z.object({
      max_clients: slabLimit,
      monthly_price: optionalCount,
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
  /** Retired: no longer sold; current customers keep it. */
  status: z.enum(["active", "retired"]).optional().default("active"),
  is_default: z.boolean().optional().default(false),
}).superRefine((plan, ctx) => {
  // "Contact us" after the last slab needs a limit to stop at.
  const last = plan.slabs.length - 1;
  if (plan.after_last_slab === "contact" && last >= 0 && plan.slabs[last].max_clients === null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["slabs", last, "max_clients"],
      message: "subscription.plan.editor.after_last.limit_needed",
    });
  }

  // Every slab needs a price for the period the plan bills by.
  const yearly = plan.billing_interval === "year";
  plan.slabs.forEach((slab, index) => {
    if (!yearly && slab.monthly_price === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["slabs", index, "monthly_price"], message: "subscription.plan.price_required" });
    }
    if (yearly && slabYearlyPrice(slab, plan.yearly_mode) === null) {
      const field = plan.yearly_mode === "ten_months" ? "monthly_price" : "yearly_price";
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: plan.yearly_mode === "none" ? ["yearly_mode"] : ["slabs", index, field],
        message: "subscription.plan.yearly_price_required",
      });
    }
  });
});

/** A slab's price for a year, as the plan's yearly mode says; null when it is not sold yearly. */
export function slabYearlyPrice(
  slab: { monthly_price: number | null; yearly_price?: number | null },
  mode: "ten_months" | "manual" | "none" | undefined
): number | null {
  if (mode === "none") {
    return null;
  }
  if (slab.yearly_price !== null && slab.yearly_price !== undefined) {
    return slab.yearly_price;
  }

  return mode === "manual" || slab.monthly_price === null ? null : slab.monthly_price * 10;
}

export const SubscriptionPlanFormSchema = z.preprocess(openLastSlab, PlanFormObject);

export type SubscriptionPlanFormInput = z.input<typeof PlanFormObject>;
export type SubscriptionPlanFormValues = z.output<typeof PlanFormObject>;
