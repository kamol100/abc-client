import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DashboardFundSummaryCard from "@/components/dashboard/items/DashboardFundSummaryCard";
import { DashboardFundSummarySchema } from "@/components/dashboard/dashboard-type";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

describe("DashboardFundSummaryCard", () => {
  // ড্যাশবোর্ড যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «অ্যাডমিন সব ফান্ডের শিরোনাম দেখে»।
  it("Fund card - every fund (Admin): titled All Funds with cash and bKash below", () => {
    const data = DashboardFundSummarySchema.parse({ scope: "all", has_fund: true, total_fund_amount: 18000, total_cash_amount: 14500, total_bkash_amount: 3500 });
    render(<DashboardFundSummaryCard data={data} isLoading={false} isRefreshing={false} isError={false} />);

    expect(screen.getByText("dashboard.cards.fund_all")).toBeInTheDocument();
    expect(screen.getByText("dashboard.metrics.cash_amount")).toBeInTheDocument();
    expect(screen.getByText("dashboard.metrics.bkash_amount")).toBeInTheDocument();
  });

  // ড্যাশবোর্ড যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «স্টাফ নিজের ফান্ডের শিরোনাম দেখে»।
  it("Fund card - own money (staff): titled My Fund", () => {
    const data = DashboardFundSummarySchema.parse({ scope: "own", has_fund: true, total_fund_amount: 2000, total_cash_amount: 1500, total_bkash_amount: 500 });
    render(<DashboardFundSummaryCard data={data} isLoading={false} isRefreshing={false} isError={false} />);

    expect(screen.getByText("dashboard.cards.fund_own")).toBeInTheDocument();
  });

  // ড্যাশবোর্ড যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «পুরনো API-তে scope না থাকলে আগের মতো দেখায়»।
  it("Fund card - older API without scope or has_fund: treated as every fund and shown", () => {
    const data = DashboardFundSummarySchema.parse({ total_fund_amount: 10, total_cash_amount: 10, total_bkash_amount: 0 });

    expect(data.scope).toBe("all");
    expect(data.has_fund).toBe(true);
  });
});
