import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceInvoiceTrack,
  clientAdvancePaymentSchema,
} from "@/components/client-area/payments/client-advance-payment";
import { ClientAdvancePaymentForm } from "@/components/client-area/payments/client-advance-payment-form";
import bn from "@/public/lang/bn.json";
import en from "@/public/lang/en.json";

type PaymentState = {
  payment: { id: string; total_due: number; invoice: { invoice_id: string }[] } | null;
  isLoading: boolean;
};

const paymentState = vi.hoisted(() => ({
  current: { payment: null, isLoading: false } as PaymentState,
}));
const startPayment = vi.hoisted(() => vi.fn());

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("@/components/client-area/use-client-invoice-payment", () => ({
  useClientInvoicePayment: () => paymentState.current,
}));

vi.mock("@/components/bkash-payment/use-bkash-payment", () => ({
  useBkashPayment: () => ({ startPayment, isCreating: false }),
}));

const firstError = (due: number, amount: unknown) =>
  clientAdvancePaymentSchema(due).safeParse({ amount }).error?.issues[0]?.message;

describe("Client advance payment by bKash", () => {
  beforeEach(() => {
    startPayment.mockReset();
    paymentState.current = { payment: { id: "client-1", total_due: 0, invoice: [] }, isLoading: false };
  });

  // বকেয়া না থাকলে অগ্রিমের সীমা যাচাই করি: ১০ টাকার কম বা ২৫,০০০ টাকার বেশি হলে ত্রুটি, মাঝের অঙ্ক গ্রহণ হয়।
  it("Advance amount - nothing due: accepts 10 to 25,000 taka and rejects amounts outside it", () => {
    expect(firstError(0, 9)).toBe("wallet.client_advance.errors.min");
    expect(firstError(0, "")).toBe("wallet.client_advance.errors.min");
    expect(firstError(0, 10)).toBeUndefined();
    expect(firstError(0, 25000)).toBeUndefined();
    expect(firstError(0, 25001)).toBe("wallet.client_advance.errors.max");
  });

  // বকেয়া থাকলে সীমা যাচাই করি: ১ টাকা থেকে শুরু, আর সর্বোচ্চ বকেয়া + ২৫,০০০ টাকা।
  it("Advance amount - with a due: accepts 1 taka up to the due plus 25,000 taka", () => {
    expect(firstError(500, 0)).toBe("wallet.client_advance.errors.min_due");
    expect(firstError(500, 1)).toBeUndefined();
    expect(firstError(500, 25500)).toBeUndefined();
    expect(firstError(500, 25501)).toBe("wallet.client_advance.errors.max");
  });

  // bKash-এ পাঠানো invoice reference যাচাই করি: বকেয়া বিল থাকলে সেগুলোর নম্বর, না থাকলে ADV চিহ্ন।
  it("Advance invoice reference: lists the due bills, or an ADV mark when nothing is due", () => {
    expect(advanceInvoiceTrack(["101", "102"])).toBe("101,102");
    expect(advanceInvoiceTrack([], new Date(2026, 10, 29, 9, 5))).toBe("ADV-0905");
  });

  // ডায়ালগে অঙ্ক দিয়ে পে করলে যাচাই করি: গ্রাহকের আইডি, অঙ্ক ও পেমেন্ট পেজে ফেরার ঠিকানা সহ bKash পেমেন্ট শুরু হয়।
  it("Advance payment dialog: starts a bKash payment for the entered amount and returns to the payments page", async () => {
    render(<ClientAdvancePaymentForm />);

    fireEvent.click(screen.getByRole("button", { name: "wallet.pay_with_bkash" }));
    fireEvent.change(await screen.findByRole("spinbutton"), { target: { value: "300" } });
    const payButtons = screen.getAllByRole("button", { name: "wallet.pay_with_bkash" });
    fireEvent.click(payButtons[payButtons.length - 1]);

    await waitFor(() => expect(startPayment).toHaveBeenCalledTimes(1));
    expect(startPayment.mock.calls[0][0]).toMatchObject({
      clientId: "client-1",
      amount: 300,
      returnTarget: "client-payments",
    });
    expect(screen.getByText("wallet.client_advance.hint")).toBeInTheDocument();
  });

  // সীমার নিচের অঙ্ক দিলে যাচাই করি: bKash পেমেন্ট শুরু হয় না।
  it("Advance payment dialog - amount below the minimum: does not start a bKash payment", async () => {
    render(<ClientAdvancePaymentForm />);

    fireEvent.click(screen.getByRole("button", { name: "wallet.pay_with_bkash" }));
    fireEvent.change(await screen.findByRole("spinbutton"), { target: { value: "5" } });
    const payButtons = screen.getAllByRole("button", { name: "wallet.pay_with_bkash" });
    fireEvent.click(payButtons[payButtons.length - 1]);

    expect(await screen.findByText("wallet.client_advance.errors.min")).toBeInTheDocument();
    expect(startPayment).not.toHaveBeenCalled();
  });

  // গ্রাহকের তথ্য লোড না হওয়া পর্যন্ত যাচাই করি: bKash বাটন নিষ্ক্রিয় থাকে।
  it("Advance payment button - client data not loaded: stays disabled", () => {
    paymentState.current = { payment: null, isLoading: true };

    render(<ClientAdvancePaymentForm />);

    expect(screen.getByRole("button", { name: "wallet.pay_with_bkash" })).toBeDisabled();
  });

  // নতুন লেখাগুলো ইংরেজি ও বাংলা দুই ফাইলেই আছে কি না যাচাই করি।
  it("Advance payment texts: exist in both English and Bengali", () => {
    for (const lang of [en, bn]) {
      expect(lang.wallet.client_advance.hint).toBeTruthy();
      expect(lang.wallet.client_advance.hint_due).toContain("{{due}}");
      expect(Object.keys(lang.wallet.client_advance.errors)).toEqual(["min", "min_due", "max"]);
      expect(lang.pay.bkash.back_to_payments).toBeTruthy();
    }
  });
});
