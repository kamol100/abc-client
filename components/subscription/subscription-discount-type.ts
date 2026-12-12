import { nullableDateOnly } from "@/lib/validations/date-fields";
import { z } from "zod";

/** A subscription's price now, as PriceCalculator gives it (taka, whole numbers). */
export type SubscriptionPrice = {
  period: "month" | "year";
  full: number;
  discount: number;
  discount_label?: string | null;
  tax: number;
  tax_percent: number;
  total: number;
  locked: boolean;
};

export type SubscriptionDiscount = {
  id: string;
  type: "percent" | "fixed";
  value: number;
  duration: "forever" | "months" | "until";
  months: number | null;
  starts_at: string;
  ends_at: string | null;
  reason: string | null;
  active: boolean;
};

/** GET/PUT/DELETE /company-subscriptions/{id}/discount */
export type SubscriptionDiscountPayload = {
  discount: SubscriptionDiscount | null;
  price: SubscriptionPrice;
};

/** A subscriber's one discount: percent (1–100) or taka a month, for ever, N bills, or until a date. */
export const SubscriptionDiscountFormSchema = z
  .object({
    type: z.enum(["percent", "fixed"]).default("percent"),
    value: z.coerce.number().int().min(1, { message: "subscription.discount.errors.value" }),
    duration: z.enum(["forever", "months", "until"]).default("forever"),
    months: z.preprocess((value) => (value === "" || value === null ? undefined : value), z.coerce.number().int().min(1).max(120).optional()),
    until: nullableDateOnly,
    reason: z.string().max(255).nullable().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.type === "percent" && values.value > 100) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "subscription.discount.errors.percent" });
    }
    if (values.duration === "months" && !values.months) {
      ctx.addIssue({ code: "custom", path: ["months"], message: "subscription.discount.errors.months" });
    }
    if (values.duration === "until" && !values.until) {
      ctx.addIssue({ code: "custom", path: ["until"], message: "subscription.discount.errors.until" });
    }
  });

export type SubscriptionDiscountFormValues = z.output<typeof SubscriptionDiscountFormSchema>;

/** The form's values as the discount API takes them: a duration's extra field only with it. */
export function discountPayload(values: SubscriptionDiscountFormValues) {
  return {
    type: values.type,
    value: values.value,
    duration: values.duration,
    months: values.duration === "months" ? values.months ?? null : null,
    until: values.duration === "until" ? values.until ?? null : null,
    reason: values.reason?.trim() ? values.reason.trim() : null,
  };
}

/** A saved discount as the form's starting values. */
export function discountToFormValues(discount: SubscriptionDiscount | null): Record<string, unknown> {
  if (!discount) {
    return { type: "percent", value: "", duration: "forever", months: "", until: null, reason: "" };
  }

  return {
    type: discount.type,
    value: discount.value,
    duration: discount.duration,
    months: discount.months ?? "",
    until: discount.duration === "until" ? discount.ends_at : null,
    reason: discount.reason ?? "",
  };
}
