import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DashboardResellerCollectionSchema } from "@/components/dashboard/dashboard-type";
import { resolveDashboardVisibility } from "@/components/dashboard/dashboard-visibility";
import DashboardResellerCollectionCard from "@/components/dashboard/items/DashboardResellerCollectionCard";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));

describe("DashboardResellerCollectionCard", () => {
  // রিসেলার কালেকশন কার্ডে মোট অঙ্ক আর আজ, এই মাস ও গত মাসের অঙ্ক দেখায় কি না যাচাই করি।
  it("Dashboard reseller collection card: shows the total and the today, this month and last month amounts", () => {
    const data = DashboardResellerCollectionSchema.parse({
      total_amount: "125000",
      today_amount: 1500,
      this_month_amount: 35000,
      last_month_amount: 42000,
    });

    render(
      <DashboardResellerCollectionCard data={data} isLoading={false} isRefreshing={false} isError={false} />,
    );

    expect(screen.getByText("dashboard.cards.reseller_collection")).toBeInTheDocument();
    expect(screen.getAllByText("125,000.00/-").length).toBeGreaterThan(0);
    expect(screen.getAllByText("1,500.00/-").length).toBeGreaterThan(0);
    expect(screen.getAllByText("35,000.00/-").length).toBeGreaterThan(0);
    expect(screen.getAllByText("42,000.00/-").length).toBeGreaterThan(0);
    expect(screen.getByText("dashboard.metrics.today")).toBeInTheDocument();
    expect(screen.getByText("dashboard.metrics.this_month")).toBeInTheDocument();
    expect(screen.getByText("dashboard.metrics.last_month")).toBeInTheDocument();
  });

  // কার্ডটি শুধু dashboard-card.reseller-collection পারমিশন থাকলে আর সেটিং বন্ধ না থাকলে দেখায় কি না যাচাই করি।
  it("Dashboard reseller collection card: shows only with its permission and while its setting is not off", () => {
    const allowed = (permission: string) => permission === "dashboard-card.reseller-collection";

    expect(resolveDashboardVisibility(allowed, {}).resellerCollection).toBe(true);
    expect(resolveDashboardVisibility(allowed, { dashboard_show_reseller_collection: 0 }).resellerCollection).toBe(false);
    expect(resolveDashboardVisibility(() => false, {}).resellerCollection).toBe(false);
  });
});
