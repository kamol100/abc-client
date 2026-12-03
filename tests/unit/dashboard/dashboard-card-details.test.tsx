import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DashboardInvoicePaidSummaryCard from "@/components/dashboard/items/DashboardInvoicePaidSummaryCard";
import DashboardInvoiceSummaryCard from "@/components/dashboard/items/DashboardInvoiceSummaryCard";
import DashboardResellerCollectionCard from "@/components/dashboard/items/DashboardResellerCollectionCard";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));

// The lists need the API; here only which list opens, and for which period, matters.
vi.mock("@/components/dashboard/items/DashboardCardDetails", () => ({
  DashboardInvoiceDetails: ({ period, due }: { period: string; due?: boolean }) => (
    <div data-testid="details">{`invoice:${period}:${due ? "due" : "all"}`}</div>
  ),
  DashboardInvoicePaidDetails: ({ period }: { period: string }) => <div data-testid="details">{`paid:${period}`}</div>,
  DashboardResellerCollectionDetails: ({ period }: { period: string }) => (
    <div data-testid="details">{`reseller:${period}`}</div>
  ),
}));

const state = { isLoading: false, isRefreshing: false, isError: false };

describe("Dashboard card details", () => {
  // বাকি ইনভয়েস কার্ডে শূন্য অঙ্কে বাটন থাকে না; শূন্যের বেশি অঙ্কে ক্লিক করলে সেই মাসের বাকি ইনভয়েসের তালিকা খোলে।
  it("Dashboard invoice due card: a zero amount is plain and an amount above zero opens that month's due invoices", async () => {
    render(
      <DashboardInvoiceSummaryCard
        {...state}
        due
        titleKey="dashboard.cards.invoices_due"
        data={{ total_invoice_amount: 900, this_month_invoice_amount: 0, last_month_invoice_amount: 900 }}
      />,
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveTextContent("900.00/-");
    expect(buttons[0]).toHaveClass("[&_span]:underline");

    fireEvent.click(buttons[0]);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(await screen.findByTestId("details")).toHaveTextContent("invoice:last_month:due");
  });

  // ইনভয়েস কার্ডে এই মাসের অঙ্কে ক্লিক করলে সব ইনভয়েসের (শুধু বাকি নয়) তালিকা খোলে।
  it("Dashboard invoice card: this month's amount opens all invoices of this month", async () => {
    render(
      <DashboardInvoiceSummaryCard
        {...state}
        data={{ total_invoice_amount: 300, this_month_invoice_amount: 300, last_month_invoice_amount: 0 }}
      />,
    );

    fireEvent.click(screen.getByRole("button"));

    expect(await screen.findByTestId("details")).toHaveTextContent("invoice:this_month:all");
  });

  // ইনভয়েস পরিশোধ কার্ডে আজ, এই মাস ও গত মাস তিনটি অঙ্কই ক্লিক করা যায় এবং আজকের অঙ্ক আজকের তালিকা খোলে।
  it("Dashboard invoice paid card: today, this month and last month open their collection list", async () => {
    render(
      <DashboardInvoicePaidSummaryCard
        {...state}
        data={{ total_paid_amount: 700, today_paid_amount: 100, this_month_paid_amount: 300, last_month_paid_amount: 400 }}
      />,
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(3);

    fireEvent.click(buttons[0]);

    expect(await screen.findByTestId("details")).toHaveTextContent("paid:today");
  });

  // রিসেলার কালেকশন কার্ডে গত মাসের অঙ্কে ক্লিক করলে গত মাসের রিসেলার রিচার্জের তালিকা খোলে।
  it("Dashboard reseller collection card: last month's amount opens last month's reseller recharges", async () => {
    render(
      <DashboardResellerCollectionCard
        {...state}
        data={{ total_amount: 5000, today_amount: 0, this_month_amount: 0, last_month_amount: 5000 }}
      />,
    );

    fireEvent.click(screen.getByRole("button"));

    expect(await screen.findByTestId("details")).toHaveTextContent("reseller:last_month");
  });
});
