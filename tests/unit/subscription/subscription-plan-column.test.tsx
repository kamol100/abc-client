import { render, screen } from "@testing-library/react";
import type { CellContext, ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { SubscriptionPlanColumns } from "@/components/subscription/subscription-plan-column";
import type { SubscriptionPlanRow } from "@/components/subscription/subscription-plan-type";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: () => false }),
}));

vi.mock("@/components/subscription/subscription-plan-form", () => ({
  default: () => null,
}));

vi.mock("@/components/subscription/plan-feature-matrix", () => ({
  default: () => null,
}));

vi.mock("@/components/delete-modal", () => ({
  DeleteModal: () => null,
}));

const plan: SubscriptionPlanRow = {
  id: "plan-1",
  name: "Growth",
  price: 1200,
  billing_interval: "month",
  is_active: true,
  visibility: "public",
  trial_days: 7,
  slabs: [
    { position: 1, min_clients: 0, max_clients: 100, monthly_price: 500 },
    { position: 2, min_clients: 101, max_clients: 500, monthly_price: 900 },
  ],
};

function renderCell(accessorKey: string, row: Partial<SubscriptionPlanRow>) {
  const column = SubscriptionPlanColumns.find(
    (item) => "accessorKey" in item && item.accessorKey === accessorKey,
  ) as ColumnDef<SubscriptionPlanRow> | undefined;

  if (!column?.cell || typeof column.cell !== "function") {
    throw new Error(`Missing cell for ${accessorKey}`);
  }

  return render(<>{column.cell({ row: { original: row } } as CellContext<SubscriptionPlanRow, unknown>)}</>);
}

describe("SubscriptionPlanColumns", () => {
  // প্ল্যান তালিকায় পুরোনো দাম/সীমার বদলে দৃশ্যমানতা, দামের ধাপ ও ট্রায়ালের কলাম আছে কিনা যাচাই করি।
  it("Subscription plan column: includes visibility, slabs, trial and status", () => {
    const keys = SubscriptionPlanColumns.map((column) =>
      "accessorKey" in column ? column.accessorKey : column.id,
    );

    expect(keys).toEqual([
      "name",
      "audience",
      "visibility",
      "slabs",
      "trial_days",
      "is_active",
      "actions",
    ]);
  });

  // দামের ধাপের সারাংশে ধাপের সংখ্যা ও শেষ ধাপের ক্লায়েন্ট সীমা দেখায় কিনা যাচাই করি।
  it("Subscription plan column: summarises the price slabs and the top client limit", () => {
    renderCell("slabs", plan);

    expect(screen.getByText("subscription.plan.slab.summary")).toBeInTheDocument();
    expect(screen.getByText("subscription.plan.slab.up_to")).toBeInTheDocument();
  });

  // শেষ ধাপে সীমা না থাকলে "সীমা নেই" দেখায় কিনা যাচাই করি।
  it("Subscription plan column: shows no client limit when the last slab is open", () => {
    renderCell("slabs", {
      ...plan,
      slabs: [{ position: 1, min_clients: 0, max_clients: null, monthly_price: 500 }],
    });

    expect(screen.getByText("subscription.plan.slab.no_limit")).toBeInTheDocument();
  });

  // মাসিকে বিক্রি না হওয়া প্ল্যানে সারাংশ বার্ষিক দাম দেখায়, "৳০/মাস" নয় কিনা যাচাই করি।
  it("Subscription plan column: shows the yearly price for a plan that is not sold by the month", () => {
    renderCell("slabs", {
      ...plan,
      billing_interval: "year",
      yearly_mode: "manual",
      slabs: [{ position: 1, min_clients: 0, max_clients: null, monthly_price: null, yearly_price: 9000 }],
    });

    expect(screen.getByText("subscription.plan.slab.summary_yearly")).toBeInTheDocument();
  });

  // প্রাইভেট প্ল্যানে "প্রাইভেট" ব্যাজ ও বাছাই করা গ্রাহকের সংখ্যা দেখায় কিনা যাচাই করি।
  it("Subscription plan column: marks a private plan and counts its picked customers", () => {
    renderCell("visibility", {
      ...plan,
      visibility: "private",
      audience_subscribers: [{ type: "company", id: "c-1", name: "Acme" }],
    });

    expect(screen.getByText("subscription.plan.visibility.private")).toBeInTheDocument();
    expect(screen.getByText("subscription.plan.visibility.audience_count")).toBeInTheDocument();
  });

  // সাবস্ক্রিপশন, প্ল্যান ও ফিচার যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows active and inactive status»।
  it("Subscription plan column: shows active and inactive status", () => {
    renderCell("is_active", plan);
    expect(screen.getByText("common.active")).toBeInTheDocument();

    renderCell("is_active", { ...plan, is_active: false });
    expect(screen.getByText("common.inactive")).toBeInTheDocument();
  });
});
