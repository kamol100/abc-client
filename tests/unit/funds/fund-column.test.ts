import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
vi.mock("@/context/app-provider", () => ({ usePermissions: () => ({ hasPermission: () => true }) }));

import { getFundColumns } from "@/components/funds/fund-column";
import { FundRowSchema } from "@/components/funds/fund-type";

const keyOf = (column: unknown): string | undefined => {
  const value = column as { accessorKey?: string; id?: string };
  return value.accessorKey ?? value.id;
};

describe("fund columns", () => {
  // ফান্ড তালিকায় ব্যালেন্সের ঠিক পরে আজকের কালেকশন, তার পরে এই মাসের কালেকশন কলাম আছে কিনা যাচাই করি।
  it("Fund list: shows today's collection right after the balance, then this month's", () => {
    const keys = getFundColumns(() => undefined).map(keyOf);

    expect(keys.indexOf("today_collection")).toBe(keys.indexOf("balance") + 1);
    expect(keys.indexOf("this_month_collection")).toBe(keys.indexOf("today_collection") + 1);
  });

  // API থেকে আজকের কালেকশন না এলে শূন্য ধরা হয় কিনা যাচাই করি।
  it("Fund row: reads today's collection from the API and treats a missing one as 0", () => {
    expect(FundRowSchema.parse({ id: 1, name: "cash", today_collection: "750.5" }).today_collection).toBe(750.5);
    expect(FundRowSchema.parse({ id: 1, name: "cash" }).today_collection).toBe(0);
  });

  // API থেকে এই মাসের কালেকশন না এলে শূন্য ধরা হয় কিনা যাচাই করি।
  it("Fund row: reads this month's collection from the API and treats a missing one as 0", () => {
    expect(FundRowSchema.parse({ id: 1, name: "cash", this_month_collection: "1200.25" }).this_month_collection).toBe(1200.25);
    expect(FundRowSchema.parse({ id: 1, name: "cash" }).this_month_collection).toBe(0);
  });
});
