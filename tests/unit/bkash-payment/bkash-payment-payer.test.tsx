import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PayerCell } from "@/components/bkash-payments/bkash-payment-column";
import type { BkashPaymentRow } from "@/components/bkash-payments/bkash-payment-type";

vi.mock("@/components/delete-modal", () => ({
  DeleteModal: () => null,
}));

vi.mock("@/components/bkash-payments/bkash-payment-retry", () => ({
  useBkashPaymentRetry: () => ({ retry: vi.fn(), isPending: false }),
}));

const payment = (extra: Partial<BkashPaymentRow>): BkashPaymentRow => ({
  id: "p-1",
  payment_id: "TR1",
  purpose: "wallet_recharge",
  status: "recorded",
  money_received: true,
  amount: 500,
  payer_account: "01712345678",
  ...extra,
});

describe("PayerCell", () => {
  // রিসেলার নিজের প্যানেল থেকে ওয়ালেট রিচার্জ করলে রিসেলারের নাম আর তার নিচে বিকাশ নম্বর দেখায় কি না যাচাই করি।
  it("bKash payment payer: a reseller's wallet recharge shows the reseller name over the bKash number", () => {
    render(<PayerCell payment={payment({ reseller: { id: "r-1", name: "Rahim Net" } })} />);

    expect(screen.getByText("Rahim Net")).toBeInTheDocument();
    expect(screen.getByText("01712345678")).toBeInTheDocument();
  });

  // ক্লায়েন্টের পেমেন্টে আগের মতো ক্লায়েন্টের নাম ও PPPoE নাম দেখায়, রিসেলারের নাম নয়।
  it("bKash payment payer: a client payment shows the client and PPPoE name, not the reseller", () => {
    render(
      <PayerCell
        payment={payment({
          purpose: "client_invoice",
          client: { id: "c-1", name: "Karim", pppoe_username: "karim.pppoe" },
          reseller: { id: "r-1", name: "Rahim Net" },
        })}
      />,
    );

    expect(screen.getByText("Karim")).toBeInTheDocument();
    expect(screen.getByText("karim.pppoe")).toBeInTheDocument();
    expect(screen.queryByText("Rahim Net")).toBeNull();
  });

  // ক্লায়েন্ট বা রিসেলার না থাকলে (কোম্পানির নিজের রিচার্জ) শুধু বিকাশ নম্বর দেখায়।
  it("bKash payment payer: without a client or reseller only the bKash number shows", () => {
    const { container } = render(<PayerCell payment={payment({ reseller: null })} />);

    expect(screen.getByText("01712345678")).toBeInTheDocument();
    expect(container.querySelectorAll("span")).toHaveLength(1);
  });
});
