import { describe, expect, it } from "vitest";
import { applicableKeys, slabText, type RolloutRow } from "@/components/subscription/subscription-rollout-type";

function row(overrides: Partial<RolloutRow>): RolloutRow {
  return {
    key: "company:7",
    kind: "slab",
    applicable: true,
    audience: "company",
    company: { id: 7, name: "Genfive" },
    reseller: null,
    clients: 600,
    plan: { id: "p", name: "Basic" },
    billing_period: "month",
    slab: { position: 1, min_clients: 0, max_clients: 500 },
    price: 1000,
    new_plan: null,
    new_slab: { position: 2, min_clients: 501, max_clients: 1000 },
    new_price: 1500,
    legacy: [],
    ...overrides,
  };
}

describe("subscription rollout", () => {
  // "সব প্রয়োগ" শুধু প্রয়োগযোগ্য সারির key পাঠায়, প্ল্যাটফর্মের সিদ্ধান্ত লাগা সারি বাদ দেয় কিনা যাচাই করি।
  it("Apply all: sends only the rows the API can carry out", () => {
    const rows = [
      row({ key: "company:7" }),
      row({ key: "company:8", kind: "contact", applicable: false }),
      row({ key: "reseller:20", kind: "assign", audience: "reseller" }),
    ];

    expect(applicableKeys(rows)).toEqual(["company:7", "reseller:20"]);
  });

  // স্ল্যাবের সীমা "501–1,000" আর শেষ ধাপ "1,001+" হিসেবে দেখায় কিনা যাচাই করি।
  it("Slab text: shows a bounded slab as a range and the last slab as open-ended", () => {
    expect(slabText({ position: 2, min_clients: 501, max_clients: 1000 })).toEqual({ position: 2, range: "501–1,000" });
    expect(slabText({ position: 3, min_clients: 1001, max_clients: null })).toEqual({ position: 3, range: "1,001+" });
    expect(slabText(null)).toBeNull();
  });
});
