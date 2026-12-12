import { describe, expect, it } from "vitest";
import { isConditionPassing, rulesOf } from "@/components/form-builder/core/conditions";
import FeatureFormFieldSchema from "@/components/subscription/feature-form-schema";
import { FeatureCreateSchema, FeatureFormSchema } from "@/components/subscription/feature-type";

describe("feature form", () => {
  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «requires a lowercase key when creating a feature»।
  it("Subscription feature form: requires a lowercase key when creating a feature", () => {
    expect(FeatureCreateSchema.safeParse({ name: "Inventory" }).success).toBe(false);
    expect(FeatureCreateSchema.safeParse({ key: "Inventory", name: "Inventory" }).success).toBe(false);

    const parsed = FeatureCreateSchema.parse({
      key: "inventory",
      name: "Inventory",
    });

    expect(parsed.key).toBe("inventory");
    expect(parsed.name).toBe("Inventory");
    expect(parsed.sort_order).toBe(0);
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «updates name and description without a key»।
  it("Subscription feature form: updates name and description without a key", () => {
    const parsed = FeatureFormSchema.parse({
      name: "Stock",
      description: "Updated",
      sort_order: "8",
    });

    expect(parsed).toMatchObject({
      name: "Stock",
      description: "Updated",
      sort_order: 8,
      kind: "core",
    });
  });

  // অ্যাড-অন ফিচারের শর্ত যাচাই করি: খালি ঘর ০ হয়, আর সীমার বাইরে মান দিলে ফর্ম আটকায়।
  it("Subscription feature form: saves empty add-on boxes as 0 and refuses a discount over 100%", () => {
    const parsed = FeatureFormSchema.parse({
      name: "Inventory",
      kind: "addon",
      addon_offered_to: "reseller",
      addon_company_price: "",
      addon_reseller_price: "300",
      addon_discount_percent: "",
      addon_discount_months: "3",
      addon_trial_days: "",
      addon_expired_mode: "read_only",
    });

    expect(parsed).toMatchObject({
      kind: "addon",
      addon_offered_to: "reseller",
      addon_company_price: 0,
      addon_reseller_price: 300,
      addon_discount_percent: 0,
      addon_discount_months: 3,
      addon_trial_days: 0,
    });
    expect(FeatureFormSchema.safeParse({ name: "Inventory", kind: "addon", addon_discount_percent: "101" }).success).toBe(false);
  });

  // ফর্মে অ্যাড-অনের ঘরগুলো শুধু অ্যাড-অন বাছলে দেখায়, আর মূল্য দেখায় যার কাছে বিক্রি হয় তার জন্য।
  it("Subscription feature form: shows add-on terms only for an add-on and each price only for its buyers", () => {
    const fields = FeatureFormFieldSchema("edit");
    const visible = (name: string, values: Record<string, unknown>) => {
      const condition = fields.find((field) => field.name === name)?.visibleWhen;
      if (!condition) return true;
      return isConditionPassing(condition, rulesOf(condition).map((rule) => values[rule.field]));
    };

    expect(visible("addon_offered_to", { kind: "core" })).toBe(false);
    expect(visible("addon_offered_to", { kind: "addon" })).toBe(true);
    expect(visible("addon_company_price", { kind: "addon", addon_offered_to: "reseller" })).toBe(false);
    expect(visible("addon_reseller_price", { kind: "addon", addon_offered_to: "reseller" })).toBe(true);
    expect(visible("addon_company_price", { kind: "addon", addon_offered_to: "both" })).toBe(true);
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the key field only when creating»।
  it("Subscription feature form: shows the key field only when creating", () => {
    const createKey = FeatureFormFieldSchema("create").find((field) => field.name === "key");
    const editKey = FeatureFormFieldSchema("edit").find((field) => field.name === "key");

    expect(createKey?.permission).toBe(true);
    expect(editKey?.permission).toBe(false);
  });
});
