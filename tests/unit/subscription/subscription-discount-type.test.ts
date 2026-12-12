import { describe, expect, it } from "vitest";
import {
  discountPayload,
  discountToFormValues,
  SubscriptionDiscountFormSchema,
} from "@/components/subscription/subscription-discount-type";

describe("subscription discount form", () => {
  // কয়েকটি বিলের ছাড়ে শুধু বিলের সংখ্যা যায়, শেষ তারিখ যায় না — যাচাই করি।
  it("Discount form: sends the number of bills only for a discount on some bills", () => {
    const values = SubscriptionDiscountFormSchema.parse({
      type: "percent",
      value: "20",
      duration: "months",
      months: "3",
      until: "2027-05-01",
      reason: "  loyal customer ",
    });

    expect(discountPayload(values)).toEqual({
      type: "percent",
      value: 20,
      duration: "months",
      months: 3,
      until: null,
      reason: "loyal customer",
    });
  });

  // ১০০-এর বেশি শতাংশ, বিলের সংখ্যা ছাড়া "কয়েকটি বিল" আর তারিখ ছাড়া "তারিখ পর্যন্ত" আটকায় কিনা যাচাই করি।
  it("Discount form: rejects a percent over 100 and a duration without its bills or date", () => {
    const issues = (input: Record<string, unknown>) =>
      SubscriptionDiscountFormSchema.safeParse(input).error?.issues.map((issue) => issue.message) ?? [];

    expect(issues({ type: "percent", value: 150, duration: "forever" })).toContain("subscription.discount.errors.percent");
    expect(issues({ type: "fixed", value: 150, duration: "months", months: "" })).toContain("subscription.discount.errors.months");
    expect(issues({ type: "fixed", value: 150, duration: "until", until: null })).toContain("subscription.discount.errors.until");
    expect(issues({ type: "fixed", value: 150, duration: "forever" })).toEqual([]);
  });

  // সেভ করা "তারিখ পর্যন্ত" ছাড় খুললে তার শেষ দিন ফর্মে আসে কিনা যাচাই করি।
  it("Discount form: loads a saved until-date discount with its last day", () => {
    const values = discountToFormValues({
      id: "d-1",
      type: "fixed",
      value: 300,
      duration: "until",
      months: null,
      starts_at: "2026-12-01",
      ends_at: "2027-03-31",
      reason: null,
      active: true,
    });

    expect(values).toMatchObject({ type: "fixed", value: 300, duration: "until", until: "2027-03-31" });
  });
});
