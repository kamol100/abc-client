import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/form-builder/form-builder", () => ({ default: () => null }));
vi.mock("@/components/form-trigger", () => ({ default: () => null }));
vi.mock("@/components/my-dialog", () => ({ MyDialog: () => null }));
vi.mock("@/components/subscription/subscription-plan-form-schema", () => ({ default: () => [] }));
vi.mock("@/components/subscription/subscription-plan-editor", () => ({ default: () => null }));

import { planPayload, planToFormValues } from "@/components/subscription/subscription-plan-form";
import { SubscriptionPlanFormSchema } from "@/components/subscription/subscription-plan-type";

const plan = {
  id: "plan-1",
  name: "Professional",
  audience: "reseller",
  visibility: "private" as const,
  description: "For growing resellers",
  highlights: ["Free SMS reminders"],
  price: 0,
  billing_interval: "month",
  yearly_mode: "manual" as const,
  trial_days: 14,
  tax_percent: 5,
  grace_days: 3,
  sort_order: 2,
  is_active: true,
  is_default: false,
  slabs: [
    { position: 1, min_clients: 0, max_clients: 100, monthly_price: 500, yearly_price: 5000, yearly_price_set: 4800 },
    { position: 2, min_clients: 101, max_clients: null, monthly_price: 900, yearly_price: 9000, yearly_price_set: null },
  ],
  limits: { staff: 5, routers: null, olts: 2 },
  audience_subscribers: [{ type: "reseller", id: "r-uuid-1", name: "Net Zone" }],
};

describe("subscription plan form", () => {
  // API থেকে আসা প্ল্যান এডিটরের মানে বদলে আবার পাঠালে একই ধাপ, সীমা ও গ্রাহক যায় কিনা যাচাই করি।
  it("Plan form: sends back the same slabs, limits and audience it was loaded with", () => {
    const values = SubscriptionPlanFormSchema.parse(planToFormValues(plan));
    const payload = planPayload(values);

    expect(payload.slabs).toEqual([
      { max_clients: 100, monthly_price: 500, yearly_price: 4800 },
      { max_clients: null, monthly_price: 900, yearly_price: null },
    ]);
    expect(payload.limits).toEqual({ staff: 5, routers: null, olts: 2 });
    expect(payload.audience_subscribers).toEqual([{ type: "reseller", id: "r-uuid-1" }]);
    expect(payload.highlights).toEqual(["Free SMS reminders"]);
    expect(payload.trial_days).toBe(14);
  });

  // পাবলিক প্ল্যানে বাছাই করা গ্রাহক থাকলেও তা পাঠানো হয় না কিনা যাচাই করি।
  it("Plan form: drops the picked customers when the plan is public", () => {
    const values = SubscriptionPlanFormSchema.parse({ ...planToFormValues(plan), visibility: "public" });

    expect(planPayload(values).audience_subscribers).toEqual([]);
  });

  // বার্ষিক বিল বন্ধ থাকলে ধাপের বার্ষিক দাম খালি পাঠায় কিনা যাচাই করি।
  it("Plan form: clears yearly prices when yearly billing is off", () => {
    const values = SubscriptionPlanFormSchema.parse({ ...planToFormValues(plan), yearly_mode: "none" });

    expect(planPayload(values).slabs.map((slab: { yearly_price: unknown }) => slab.yearly_price)).toEqual([null, null]);
  });

  // শেষ ধাপ ছাড়া অন্য কোনো ধাপ সীমাহীন হলে বা সীমা না বাড়লে ফর্ম আটকায় কিনা যাচাই করি।
  it("Plan form: rejects an open slab before the last one and limits that do not rise", () => {
    const base = planToFormValues(plan);
    const open = SubscriptionPlanFormSchema.safeParse({
      ...base,
      slabs: [
        { max_clients: "", monthly_price: 500, yearly_price: "" },
        { max_clients: 200, monthly_price: 900, yearly_price: "" },
      ],
    });
    const falling = SubscriptionPlanFormSchema.safeParse({
      ...base,
      after_last_slab: "contact",
      slabs: [
        { max_clients: 200, monthly_price: 500, yearly_price: "" },
        { max_clients: 100, monthly_price: 900, yearly_price: "" },
      ],
    });

    expect(open.success).toBe(false);
    expect(open.error?.issues.map((issue) => issue.message)).toContain("subscription.plan.slab.limit_required");
    expect(falling.success).toBe(false);
    expect(falling.error?.issues.map((issue) => issue.message)).toContain("subscription.plan.slab.limit_rising");
  });

  // বার্ষিক বিলের প্ল্যানে মাসিক দাম ফাঁকা থাকলে null যায় (৳০ নয়), আর মাসিক প্ল্যানে ফাঁকা দাম বা বার্ষিক প্ল্যানে বার্ষিক দাম ছাড়া ফর্ম আটকায় কিনা যাচাই করি।
  it("Plan form: a blank monthly price means not sold by the month, and each slab needs a price for the plan's billing period", () => {
    const base = planToFormValues(plan);
    const slabs = [{ max_clients: "", monthly_price: "", yearly_price: 9000 }];
    const yearlyOnly = SubscriptionPlanFormSchema.safeParse({ ...base, billing_interval: "year", yearly_mode: "manual", slabs });
    const monthlyBlank = SubscriptionPlanFormSchema.safeParse({ ...base, billing_interval: "month", slabs });
    const yearlyBlank = SubscriptionPlanFormSchema.safeParse({
      ...base,
      billing_interval: "year",
      yearly_mode: "manual",
      slabs: [{ max_clients: "", monthly_price: 500, yearly_price: "" }],
    });

    expect(yearlyOnly.success).toBe(true);
    expect(planPayload(yearlyOnly.data ?? {}).slabs).toEqual([{ max_clients: null, monthly_price: null, yearly_price: 9000 }]);
    expect(monthlyBlank.error?.issues.map((issue) => issue.message)).toContain("subscription.plan.price_required");
    expect(yearlyBlank.error?.issues.map((issue) => issue.message)).toContain("subscription.plan.yearly_price_required");
  });

  // API থেকে মাসিক দাম null এলে এডিটরে ফাঁকা দেখায়, ০ হয়ে যায় না কিনা যাচাই করি।
  it("Plan form: loads a plan that is not sold by the month with an empty monthly price", () => {
    const values = planToFormValues({
      ...plan,
      billing_interval: "year",
      yearly_mode: "manual",
      slabs: [{ position: 1, min_clients: 0, max_clients: null, monthly_price: null, yearly_price: 9000, yearly_price_set: 9000 }],
    });

    expect(values.slabs).toEqual([{ max_clients: "", monthly_price: "", yearly_price: 9000 }]);
  });

  // ধাপের ক্লায়েন্ট সীমা ০ হলে ফর্ম আটকায় (API অন্তত ১ চায়), ফাঁকা রাখলে সীমাহীন থাকে কিনা যাচাই করি।
  it("Plan form: rejects a slab limit of 0 clients and keeps an empty limit as no limit", () => {
    const base = planToFormValues(plan);
    const zero = SubscriptionPlanFormSchema.safeParse({ ...base, after_last_slab: "contact", slabs: [{ max_clients: 0, monthly_price: 500, yearly_price: "" }] });
    const open = SubscriptionPlanFormSchema.safeParse({ ...base, slabs: [{ max_clients: "", monthly_price: 500, yearly_price: "" }] });

    expect(zero.error?.issues.map((issue) => issue.message)).toContain("subscription.plan.slab.limit_min");
    expect(open.success).toBe(true);
  });

  // শেষ ধাপের পরে "সীমা নেই" বাছলে শেষ ধাপে লেখা সীমা বাদ যায়, আর "যোগাযোগ করুন" বাছলে শেষ ধাপে সীমা ছাড়া ফর্ম আটকায় কিনা যাচাই করি।
  it("Plan form: no upper limit drops the last slab's limit, and Contact us needs a limit on the last slab", () => {
    const base = planToFormValues(plan);
    const slabs = [
      { max_clients: 100, monthly_price: 500, yearly_price: "" },
      { max_clients: 50, monthly_price: 900, yearly_price: "" },
    ];
    const open = SubscriptionPlanFormSchema.safeParse({ ...base, after_last_slab: "unlimited", slabs });
    const stop = SubscriptionPlanFormSchema.safeParse({
      ...base,
      after_last_slab: "contact",
      slabs: [slabs[0], { ...slabs[1], max_clients: "" }],
    });

    expect(base.after_last_slab).toBe("unlimited");
    expect(open.success).toBe(true);
    expect(planPayload(open.data ?? {}).slabs[1].max_clients).toBeNull();
    expect(stop.error?.issues.map((issue) => issue.message)).toContain("subscription.plan.editor.after_last.limit_needed");
  });

  // হাইলাইট প্রতি লাইনে একটি করে যায়, ফাঁকা লাইন বাদ পড়ে, আর ৫টির বেশি হলে ফর্ম আটকায় কিনা যাচাই করি।
  it("Plan form: sends one highlight per typed line, skips blank lines and rejects more than 5", () => {
    const base = planToFormValues({ ...plan, highlights: ["Clients and packages", "Support tickets"] });
    const typedLines = SubscriptionPlanFormSchema.parse({ ...base, highlights: " Clients and packages \n\nSupport tickets\n" });
    const tooMany = SubscriptionPlanFormSchema.safeParse({ ...base, highlights: "1\n2\n3\n4\n5\n6" });

    expect(base.highlights).toBe("Clients and packages\nSupport tickets");
    expect(planPayload(typedLines).highlights).toEqual(["Clients and packages", "Support tickets"]);
    expect(tooMany.error?.issues.map((issue) => issue.message)).toContain("subscription.plan.editor.highlights_max");
  });

  // অবসরে পাঠানো প্ল্যান নিষ্ক্রিয় হিসেবে যায়, আর নিষ্ক্রিয় প্ল্যান এডিটরে "অবসরপ্রাপ্ত" দেখায় কিনা যাচাই করি।
  it("Plan form: a retired plan is sent as inactive, and an inactive plan loads as retired", () => {
    const loaded = planToFormValues({ ...plan, is_active: false });
    const retired = SubscriptionPlanFormSchema.parse({ ...planToFormValues(plan), status: "retired" });

    expect(loaded.status).toBe("retired");
    expect(planPayload(retired).is_active).toBe(false);
    expect(planPayload(SubscriptionPlanFormSchema.parse(planToFormValues(plan))).is_active).toBe(true);
  });
});
