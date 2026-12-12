import { z } from "zod";

const featureKeyPattern = /^[a-z][a-z0-9_]*$/;

export const FeatureRowSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  sort_order: z.coerce.number().optional(),
  permissions_count: z.coerce.number().optional(),
  kind: z.enum(["core", "addon"]).optional(),
}).passthrough();

export type FeatureRow = z.infer<typeof FeatureRowSchema>;

/** A whole number of at least 0; an empty box counts as 0. */
const count = (max: number, message: string) =>
  z.preprocess((value) => (value === "" || value === null || value === undefined ? 0 : value), z.coerce.number().int().min(0, { message }).max(max, { message }));

export const FeatureFormSchema = z.object({
  name: z.string().min(1, { message: "subscription.feature.name_required" }),
  description: z.string().optional().default(""),
  sort_order: z.coerce.number().min(0, { message: "subscription.feature.sort_order_invalid" }).optional().default(0),
  kind: z.enum(["core", "addon"]).default("core"),
  addon_offered_to: z.enum(["company", "reseller", "both"]).nullable().optional(),
  addon_company_price: count(10000000, "subscription.feature.addon.price_invalid"),
  addon_reseller_price: count(10000000, "subscription.feature.addon.price_invalid"),
  addon_discount_percent: count(100, "subscription.feature.addon.discount_percent_invalid"),
  addon_discount_months: count(120, "subscription.feature.addon.discount_months_invalid"),
  addon_trial_days: count(365, "subscription.feature.addon.trial_days_invalid"),
  addon_expired_mode: z.enum(["full", "read_only", "disabled"]).nullable().optional(),
});

export const FeatureCreateSchema = FeatureFormSchema.extend({
  key: z
    .string()
    .min(1, { message: "subscription.feature.key_required" })
    .regex(featureKeyPattern, { message: "subscription.feature.key_invalid" }),
});

export type FeatureFormInput = z.input<typeof FeatureCreateSchema>;
export type FeaturePayload = z.output<typeof FeatureCreateSchema>;
