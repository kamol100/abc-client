import { describe, expect, it } from "vitest";
import { planAction, type PlanOption } from "@/components/subscription/my-subscription-type";

const price = { period: "month" as const, full: 1000, discount: 0, tax: 0, tax_percent: 0, total: 1000, locked: false };

function option(overrides: Partial<PlanOption>): PlanOption {
  return {
    id: "p",
    name: "Pro",
    highlights: [],
    current: false,
    move: "upgrade",
    slab: { position: 1, min_clients: 0, max_clients: 500 },
    prices: { month: price, year: { ...price, period: "year", full: 10000, total: 10000 } },
    trial_days: 0,
    features: [],
    loses: [],
    ...overrides,
  };
}

describe("plan action", () => {
  // দামি প্ল্যানে নিজের মেয়াদে "এখনই আপগ্রেড", অন্য মেয়াদে শুধু "নবায়নে বদল" দেখায় কিনা যাচাই করি।
  it("Plan action: upgrades now only on the subscriber's own period", () => {
    expect(planAction(option({}), "month", "month")).toBe("upgrade");
    expect(planAction(option({}), "year", "month")).toBe("change");
  });

  // বর্তমান প্ল্যানে অন্য মেয়াদ বেছে নিলে মেয়াদ বদলের বিকল্প আসে কিনা যাচাই করি।
  it("Plan action: offers a period change on the current plan", () => {
    expect(planAction(option({ current: true, move: "current" }), "month", "month")).toBe("current");
    expect(planAction(option({ current: true, move: "current" }), "year", "month")).toBe("period");
  });

  // বর্তমান প্ল্যান অন্য মেয়াদে বিক্রি না হলে মেয়াদ বদলের বোতাম আসে না কিনা যাচাই করি।
  it("Plan action: offers no period change when the current plan is not sold for that period", () => {
    expect(planAction(option({ current: true, move: "current", prices: { month: price, year: null } }), "year", "month")).toBe("current");
  });

  // ওই মেয়াদে দাম না থাকলে বা ক্লায়েন্ট সংখ্যার ধাপ না থাকলে "যোগাযোগ" দেখায় কিনা যাচাই করি।
  it("Plan action: asks to contact when the plan has no price or slab for the subscriber", () => {
    expect(planAction(option({ prices: { month: price, year: null } }), "year", "month")).toBe("contact");
    expect(planAction(option({ move: "contact", slab: null }), "month", "month")).toBe("contact");
  });
});
