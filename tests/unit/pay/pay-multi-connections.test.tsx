import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PayInvoice from "@/components/pay/pay-invoice";
import { billDuePaisa, invoiceReference, paySelection, toPaisa } from "@/components/pay/pay-selection";
import type { ClientPaymentData, InvoiceDueItem } from "@/types/pay-types";

const startPayment = vi.hoisted(() => vi.fn());

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    i18n: { language: "en" },
  }),
}));

vi.mock("@/components/display-count", () => ({
  default: ({ amount }: { amount: number }) => <span>{amount}</span>,
}));

vi.mock("@/components/bkash-payment/use-bkash-payment", async () => {
  const actual = await vi.importActual<typeof import("@/components/bkash-payment/use-bkash-payment")>(
    "@/components/bkash-payment/use-bkash-payment",
  );
  return { ...actual, useBkashPayment: () => ({ startPayment, isCreating: false }) };
});

const bill = (id: string, amount: number | string, extra: Partial<InvoiceDueItem> = {}): InvoiceDueItem => ({
  id,
  invoice_id: id.toUpperCase(),
  invoice_type: "Internet bill",
  month: "November",
  due_date: null,
  after_discount_amount: amount,
  discount: 0,
  line_total_discount: 0,
  ...extra,
});

const connection = (id: string, name: string, invoice: InvoiceDueItem[], extra: Partial<ClientPaymentData> = {}): ClientPaymentData => ({
  id,
  name,
  phone: "01711000001",
  status: "Active",
  billing_terms: null,
  payment_terms: null,
  package: null,
  invoice,
  total_due: 0,
  total_discount: 0,
  ...extra,
});

/**
 * Home: two bills of 500. Office: one bill of 1200 with 300 paid (900 due). Shop: nothing due.
 * Opened from a pay link; the owner lets customers tick bills unless told otherwise.
 */
const customer = (canChoose = true): ClientPaymentData =>
  connection("home", "Home", [bill("h1", 500), bill("h2", "500.00")], {
    address: "House 12",
    opened_by: "link",
    can_choose_bills: canChoose,
    connections: [
      connection("office", "Office", [bill("o1", 1200, { amount_paid: 300, remaining: 900 })]),
      connection("shop", "Shop", []),
    ],
  });

const payButton = () => screen.getByTestId("pay-bkash");
const box = (id: string) => document.getElementById(id) as HTMLElement;

describe("Pay page with several connections", () => {
  beforeEach(() => {
    startPayment.mockReset();
    vi.stubGlobal("location", { pathname: "/pay" });
  });

  // টাকার যোগফল পয়সায় হিসাব হয়: ভগ্নাংশের বিল যোগ করলেও মোট অঙ্ক ঠিক থাকে, আর আংশিক পরিশোধ বাদ যায় কি না যাচাই করি।
  it("Pay amount: bills are added up in paisa, and a part payment is taken off", () => {
    expect(toPaisa("0.1") + toPaisa("0.2")).toBe(30);
    expect(billDuePaisa(bill("a", "1200.50", { amount_paid: "300.25" }))).toBe(90025);
    expect(billDuePaisa(bill("a", 1200, { amount_paid: 300, remaining: 900 }))).toBe(90000);
    expect(billDuePaisa(bill("a", 100, { amount_paid: 150 }))).toBe(0);

    const tenths = connection("c", "C", [bill("x", "0.10"), bill("y", "0.20"), bill("z", "0.30")]);
    expect(paySelection([tenths], ["x", "y", "z"]).total).toBe(60);
  });

  // বিলের নম্বরগুলো bKash-এর রেফারেন্সে যায়, সীমার বেশি লম্বা হলে কাটা পড়ে কি না যাচাই করি।
  it("Pay reference: lists the bill numbers and stays within the length limit", () => {
    expect(invoiceReference([bill("a1", 1), bill("b2", 1)])).toBe("A1,B2");
    expect(invoiceReference(Array.from({ length: 80 }, (_, i) => bill(`inv-${i}`, 1))).length).toBe(200);
  });

  // সব বকেয়া বিল শুরুতে টিক দেওয়া থাকে, আর এক bKash পেমেন্টে সব সংযোগের টিক দেওয়া বিল ও সঠিক মোট অঙ্ক যায় কি না যাচাই করি।
  it("Pay page - linked connections: every unpaid bill starts ticked and one payment carries them all with the exact total", async () => {
    const user = userEvent.setup();
    render(<PayInvoice data={customer()} />);

    expect(box("pay-connection-home")).toBeChecked();
    expect(box("pay-connection-office")).toBeChecked();
    expect(box("pay-connection-shop")).toBeDisabled();

    await user.click(payButton());

    expect(startPayment).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: "home", amount: 1900, invoiceIds: ["h1", "h2", "o1"], invoiceTrack: "H1,H2,O1", openedBy: "link" }),
    );
  });

  // মালিক বিল বাছাইয়ের অনুমতি না দিলে (ডিফল্ট) সব টিক বক্স টিক দেওয়া ও বন্ধ থাকে, আর সব বিল একসাথে পরিশোধে যায় কি না যাচাই করি।
  it("Pay page - choosing not allowed (the default): every box is ticked and locked, and every bill is paid", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<PayInvoice data={customer(false)} />);

    for (const id of ["pay-connection-home", "pay-connection-office", "pay-bill-h1", "pay-bill-h2"]) {
      expect(box(id)).toBeChecked();
      expect(box(id)).toBeDisabled();
    }
    expect(screen.getByTestId("pay-select-all")).toBeDisabled();
    expect(screen.getByText(/pay\.multi\.all_bills_note/)).toBeInTheDocument();

    await user.click(box("pay-bill-h1"));
    await user.click(payButton());
    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({ amount: 1900, invoiceIds: ["h1", "h2", "o1"] }));
    unmount();

    // A page that does not say (an older answer) is treated the same.
    const { can_choose_bills: _ignored, ...unknown } = customer();
    render(<PayInvoice data={unknown} />);
    expect(box("pay-bill-h1")).toBeDisabled();
  });

  // একটি সংযোগের টিক তুললে তার সব বিল বাদ যায়; একটি বিলের টিক তুললে শুধু সেটি বাদ যায়, মোট অঙ্ক সেই অনুযায়ী বদলায় কি না যাচাই করি।
  it("Pay page - unticking a connection or one bill: only what stays ticked is paid", async () => {
    const user = userEvent.setup();
    render(<PayInvoice data={customer()} />);

    await user.click(box("pay-connection-office"));
    await user.click(box("pay-bill-h1"));
    await user.click(payButton());

    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({ amount: 500, invoiceIds: ["h2"] }));
  });

  // কিছুই টিক না থাকলে পরিশোধের বোতাম বন্ধ থাকে; "সব নির্বাচন" আবার সব বিল টিক দেয় কি না যাচাই করি।
  it("Pay page - nothing ticked: the pay button is disabled until Select all ticks every bill again", async () => {
    const user = userEvent.setup();
    render(<PayInvoice data={customer()} />);

    await user.click(screen.getByTestId("pay-select-all"));
    expect(payButton()).toBeDisabled();
    await user.click(payButton());
    expect(startPayment).not.toHaveBeenCalled();

    await user.click(screen.getByTestId("pay-select-all"));
    await user.click(payButton());
    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({ amount: 1900 }));
  });

  // একটি সংযোগ ও একটি বিল থাকলে কোনো টিক বক্স থাকে না, বিলটি সরাসরি পরিশোধ হয় কি না যাচাই করি।
  it("Pay page - one connection with one bill: no tick boxes, the bill is paid as before", async () => {
    const user = userEvent.setup();
    render(<PayInvoice data={connection("solo", "Solo", [bill("s1", 840)])} />);

    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    await user.click(payButton());

    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({ clientId: "solo", amount: 840, invoiceIds: ["s1"] }));
  });

  // একটি সংযোগে একাধিক বকেয়া বিল থাকলে প্রতিটি বিলের আলাদা টিক বক্স থাকে কি না যাচাই করি।
  it("Pay page - one connection with two unpaid bills: each bill has its own tick box", async () => {
    const user = userEvent.setup();
    render(<PayInvoice data={connection("solo", "Solo", [bill("s1", 840), bill("s2", 160)], { can_choose_bills: true })} />);

    await user.click(box("pay-bill-s1"));
    await user.click(payButton());

    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({ amount: 160, invoiceIds: ["s2"] }));
  });
});
