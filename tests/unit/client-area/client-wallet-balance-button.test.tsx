import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientWalletBalanceButton } from "@/components/client-area/client-wallet-balance-button";
import { ClientDashboardPaymentSchema } from "@/components/client-area/dashboard/client-dashboard-type";

const paymentState = vi.hoisted(() => ({
  current: { payment: null as { wallet_balance?: number } | null, isLoading: false },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("@/components/client-area/use-client-invoice-payment", () => ({
  useClientInvoicePayment: () => paymentState.current,
}));

vi.mock("@/components/display-money", () => ({
  default: ({ amount }: { amount: number }) => <span>money:{amount}</span>,
}));

const apiPayment = {
  id: "client-1",
  name: "Kamol",
  phone: "01677217129",
  status: "Active",
  invoice: [],
  total_due: 0,
};

describe("ClientWalletBalanceButton", () => {
  beforeEach(() => {
    paymentState.current = { payment: null, isLoading: false };
  });

  // গ্রাহক পোর্টালের হেডারে ওয়ালেট ব্যালেন্স বাটন যাচাই করি: গ্রাহকের ওয়ালেটে টাকা থাকলে সেই অঙ্কটাই দেখাবে।
  it("Client wallet balance button: shows the client's wallet balance and links to the payments page", () => {
    paymentState.current = { payment: { wallet_balance: 350 }, isLoading: false };

    render(<ClientWalletBalanceButton />);

    expect(screen.getByText("money:350")).toBeInTheDocument();
    expect(screen.getByText("wallet.balance.label")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/client/payments");
  });

  // ব্যালেন্স লোড হওয়ার সময় যাচাই করি: অঙ্কের জায়গায় একই মাপের placeholder থাকবে, ভুল করে ০ দেখাবে না।
  it("Client wallet balance button: shows a placeholder instead of an amount while the balance loads", () => {
    paymentState.current = { payment: null, isLoading: true };

    render(<ClientWalletBalanceButton />);

    expect(screen.queryByText(/^money:/)).not.toBeInTheDocument();
  });

  // API থেকে ওয়ালেটের তথ্য না এলে যাচাই করি: বাটন ভাঙবে না, ব্যালেন্স ০ দেখাবে।
  it("Client wallet balance button: shows zero when the client has no wallet", () => {
    render(<ClientWalletBalanceButton />);

    expect(screen.getByText("money:0")).toBeInTheDocument();
  });

  // API-র উত্তর পার্স করার সময় যাচাই করি: wallet_balance বাদ পড়বে না, আর না থাকলে ০ ধরা হবে।
  it("Client payment data: keeps the wallet balance from the API and falls back to zero when it is missing", () => {
    expect(ClientDashboardPaymentSchema.parse({ ...apiPayment, wallet_balance: 125.5 }).wallet_balance).toBe(125.5);
    expect(ClientDashboardPaymentSchema.parse(apiPayment).wallet_balance).toBe(0);
  });
});
