import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import InvoiceReceipt from "@/components/invoices/invoice-receipt";
import { DEFAULT_INVOICE_PRINT_SETTINGS } from "@/components/invoices/invoice-print-config";
import type { InvoiceDetail } from "@/components/invoices/invoice-type";
import bn from "@/public/lang/bn.json";
import en from "@/public/lang/en.json";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
    useSettings: () => ({ settings: { company: "VP Net", support_phone: "09666777888" } }),
}));

const client = { id: 1, uuid: "client-1", sid: 99, name: "Kamal", phone: "01700000000", pppoe_username: "kamal01" };

/** A 1400 bill fully covered by the advance; the client recharged 2000, so 600 is left. */
const adjusted = {
    id: 20,
    trackID: "INV-20",
    total_amount: 0,
    discount: 0,
    line_total_discount: 0,
    total_discount: 0,
    after_discount_amount: 0,
    amount_paid: 0,
    amount_due: 0,
    advance_amount: 1400,
    bill_amount: 1400,
    wallet_balance: 600,
    client,
    lines: [
        { description: "Internet bill", amount: 1400, quantity: 1, total_amount: 1400, discount: 0 },
        { description: "Advance payment adjusted", amount: -1400, quantity: 1, total_amount: -1400, discount: 0 },
    ],
} as InvoiceDetail;

const basic = { ...DEFAULT_INVOICE_PRINT_SETTINGS, mode: "basic" as const };
const advanced = { ...DEFAULT_INVOICE_PRINT_SETTINGS, mode: "advanced" as const };

/** The amount printed on the row with this label. */
const rowValue = (label: string) => screen.getByText(label).parentElement?.lastElementChild?.textContent;

describe("Invoice receipt with an advance", () => {
    // অগ্রিম থেকে পুরো মিটে যাওয়া বিলের basic print-এ মোট বিল 1400, পরিশোধ 1400, বকেয়া 0 ও হাতে থাকা অগ্রিম 600 দেখায় কি না যাচাই করি।
    it("Basic print, 1400 bill covered by the advance: shows bill 1400, paid 1400, due 0 and 600 advance in hand", () => {
        render(<InvoiceReceipt invoices={[adjusted]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,400.00");
        expect(rowValue("invoice.receipt.paid_and_discount_advance")).toBe("1,400.00");
        expect(rowValue("invoice.receipt.total_due")).toBe("0.00");
        expect(rowValue("invoice.receipt.advance_in_hand")).toBe("600.00");
    });

    // Advanced print-এ একই হিসাব দেখায় এবং অগ্রিমের বিয়োগ line item হিসেবে ছাপে না, যাচাই করি।
    it("Advanced print, same bill: shows the same sums and leaves the minus line out of the items", () => {
        render(<InvoiceReceipt invoices={[adjusted]} printSettings={advanced} />);

        expect(rowValue("invoice.receipt.sub_total:")).toBe("1,400");
        expect(rowValue("invoice.receipt.total:")).toBe("1,400");
        expect(rowValue("invoice.receipt.paid_advance:")).toBe("1,400");
        expect(screen.queryByText("invoice.receipt.due:")).not.toBeInTheDocument();
        expect(rowValue("invoice.receipt.advance_in_hand:")).toBe("600");
        expect(screen.getByText("INV-20: Internet bill 1x1,400")).toBeInTheDocument();
        expect(screen.queryByText(/Advance payment adjusted/)).not.toBeInTheDocument();
    });

    // অগ্রিম আংশিক (500) হলে বিল 1400, পরিশোধ 500 ও বকেয়া 900 দেখায় এবং wallet খালি বলে অগ্রিমের লাইন থাকে না, যাচাই করি।
    it("Basic print, advance covers 500 of 1400: shows paid 500, due 900 and no advance in hand", () => {
        const partly = {
            ...adjusted,
            total_amount: 900,
            after_discount_amount: 900,
            amount_due: 900,
            advance_amount: 500,
            wallet_balance: 0,
        } as InvoiceDetail;
        render(<InvoiceReceipt invoices={[partly]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,400.00");
        expect(rowValue("invoice.receipt.paid_and_discount_advance")).toBe("500.00");
        expect(rowValue("invoice.receipt.total_due")).toBe("900.00");
        expect(screen.queryByText("invoice.receipt.advance_in_hand")).not.toBeInTheDocument();
    });

    // সাধারণ বিলেও client-এর wallet-এ টাকা থাকলে হাতে থাকা অগ্রিম ছাপে, এবং একই client-এর দুই invoice-এ তা একবারই গোনা হয়, যাচাই করি।
    it("Two ordinary invoices of one client with 300 in the wallet: prints 300 advance in hand once", () => {
        const ordinary = (id: number) => ({
            id,
            trackID: `INV-${id}`,
            total_amount: 500,
            after_discount_amount: 500,
            amount_paid: 500,
            amount_due: 0,
            wallet_balance: 300,
            client,
            lines: [{ description: "Internet bill", amount: 500, quantity: 1, total_amount: 500, discount: 0 }],
        }) as InvoiceDetail;
        render(<InvoiceReceipt invoices={[ordinary(31), ordinary(32)]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,000.00");
        expect(rowValue("invoice.receipt.advance_in_hand")).toBe("300.00");
    });

    // অগ্রিম দিয়ে বিল কাটার পরে নগদ পেমেন্ট হলে রসিদ নগদ পেমেন্টের, তাই "(Advance)" লেখা থাকে না, যাচাই করি।
    it("Basic print, 200 cash paid after a 500 advance: shows paid 200 without the advance label", () => {
        const cashAfter = {
            ...adjusted,
            total_amount: 900,
            after_discount_amount: 900,
            amount_paid: 200,
            amount_due: 700,
            advance_amount: 500,
            last_payment_amount: 200,
            wallet_balance: 0,
        } as InvoiceDetail;
        render(<InvoiceReceipt invoices={[cashAfter]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("200.00");
        expect(screen.queryByText("invoice.receipt.paid_and_discount_advance")).not.toBeInTheDocument();
        expect(rowValue("invoice.receipt.total_due")).toBe("700.00");
    });

    // অগ্রিম থেকে পরিশোধের লেখা ইংরেজি ও বাংলা দুই ফাইলেই আছে কি না যাচাই করি।
    it("Paid from advance labels: exist in both English and Bangla", () => {
        expect(en.invoice.receipt.paid_and_discount_advance).toBeTruthy();
        expect(bn.invoice.receipt.paid_and_discount_advance).toBeTruthy();
        expect(en.invoice.receipt.paid_advance).toBeTruthy();
        expect(bn.invoice.receipt.paid_advance).toBeTruthy();
    });

    // Wallet recharge (অগ্রিম জমার) রসিদে হাতে থাকা অগ্রিম ছাপে না, নাম বদলালেও sid দিয়ে চেনা যায়, যাচাই করি।
    it("Wallet recharge receipt, 600 in the wallet: prints no advance in hand, by sid or by the default name", () => {
        const recharge = (invoice_type: InvoiceDetail["invoice_type"]) => ({
            id: 40,
            trackID: "INV-40",
            total_amount: 600,
            after_discount_amount: 600,
            amount_paid: 600,
            amount_due: 0,
            wallet_balance: 600,
            invoice_type,
            client,
            lines: [{ description: "Advance payment", amount: 600, quantity: 1, total_amount: 600, discount: 0 }],
        }) as InvoiceDetail;

        const { unmount } = render(
            <InvoiceReceipt invoices={[recharge({ id: 3, name: "Advance", sid: 3 })]} printSettings={basic} />,
        );
        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("600.00");
        expect(screen.queryByText("invoice.receipt.advance_in_hand")).not.toBeInTheDocument();
        unmount();

        render(<InvoiceReceipt invoices={[recharge({ id: 3, name: "Wallet recharge" })]} printSettings={advanced} />);
        expect(screen.queryByText("invoice.receipt.advance_in_hand:")).not.toBeInTheDocument();
    });

    // হাতে থাকা অগ্রিমের লেখা ইংরেজি ও বাংলা দুই ফাইলেই আছে কি না যাচাই করি।
    it("Advance in hand label: exists in both English and Bangla", () => {
        expect(en.invoice.receipt.advance_in_hand).toBeTruthy();
        expect(bn.invoice.receipt.advance_in_hand).toBeTruthy();
    });
});

/** A 500 bill cleared by a staff Advance Payment of 1000; the advance line took all of it. */
const cleared = (id: number, advance_payment: InvoiceDetail["advance_payment"], wallet_balance = 0) => ({
    ...adjusted,
    id,
    trackID: `INV-${id}`,
    advance_amount: 500,
    bill_amount: 500,
    wallet_balance,
    advance_payment,
    lines: [
        { description: "Internet bill", amount: 500, quantity: 1, total_amount: 500, discount: 0 },
        { description: "Advance payment adjusted", amount: -500, quantity: 1, total_amount: -500, discount: 0 },
    ],
}) as InvoiceDetail;

describe("Invoice receipt of a bill cleared by an advance payment", () => {
    // ১০০০ টাকা অগ্রিম দিয়ে ৫০০ টাকার বিল মিটলে basic print-এ বিল ৫০০, পেইড ১০০০, বাকি ০ ও অগ্রিম ৫০০ দেখায় কি না যাচাই করি।
    it("Basic print, 500 bill cleared by a 1000 advance payment: shows bill 500, paid 1000, due 0 and 500 advance in hand", () => {
        const payment = { received: 1000, previous_advance: 0, bill: 500, due: 0, advance_left: 500, invoices: ["INV-28"] };
        render(<InvoiceReceipt invoices={[cleared(28, payment)]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("500.00");
        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("1,000.00");
        expect(screen.queryByText("invoice.receipt.paid_and_discount_advance")).not.toBeInTheDocument();
        expect(screen.queryByText("invoice.receipt.previous_advance")).not.toBeInTheDocument();
        expect(rowValue("invoice.receipt.total_due")).toBe("0.00");
        expect(rowValue("invoice.receipt.advance_in_hand")).toBe("500.00");
    });

    // পরে wallet খরচ হয়ে গেলেও পুনরায় print-এ পেমেন্টের সময়ের অগ্রিম ৫০০ দেখায়, এখনকার wallet ০ নয়, যাচাই করি।
    it("Basic reprint after the wallet was spent: shows the 500 left by the payment, not the empty wallet", () => {
        const payment = { received: 1000, previous_advance: 0, bill: 500, due: 0, advance_left: 500, invoices: ["INV-28"] };
        render(<InvoiceReceipt invoices={[cleared(28, payment, 0)]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.advance_in_hand")).toBe("500.00");
    });

    // এক অগ্রিম পেমেন্টে দুই বিল মিটলে একটি বিল print করলেও দুই বিলের মোট, পুরো পেমেন্ট ও দুই invoice নম্বর দেখায় কি না যাচাই করি।
    it("Basic print of one of two bills cleared by a 1500 payment: shows both bills 1000, paid 1500, 500 in hand and both numbers", () => {
        const payment = { received: 1500, previous_advance: 0, bill: 1000, due: 0, advance_left: 500, invoices: ["INV-27", "INV-28"] };
        render(<InvoiceReceipt invoices={[cleared(28, payment)]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,000.00");
        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("1,500.00");
        expect(rowValue("invoice.receipt.total_due")).toBe("0.00");
        expect(rowValue("invoice.receipt.advance_in_hand")).toBe("500.00");
        expect(screen.getByText(/^INV-27, INV-28 \//)).toBeInTheDocument();
    });

    // একই পেমেন্টের দুই বিল একসাথে print করলে পেমেন্ট একবারই গোনা হয় কি না যাচাই করি।
    it("Basic print of both bills of one payment together: counts the payment once", () => {
        const payment = { received: 1500, previous_advance: 0, bill: 1000, due: 0, advance_left: 500, invoices: ["INV-27", "INV-28"] };
        render(<InvoiceReceipt invoices={[cleared(27, payment), cleared(28, payment)]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,000.00");
        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("1,500.00");
        expect(rowValue("invoice.receipt.advance_in_hand")).toBe("500.00");
    });

    // আগে থেকে wallet-এ ২০০ থাকলে "আগের অগ্রিম" লাইন দেখায় এবং হিসাব মেলে (১০০০ − ২০০ − ৫০০ = ৩০০ বাকি), যাচাই করি।
    it("Basic print with 200 already in the wallet: shows previous advance 200, paid 500 and 300 still due", () => {
        const payment = { received: 500, previous_advance: 200, bill: 1000, due: 300, advance_left: 0, invoices: ["INV-28"] };
        render(<InvoiceReceipt invoices={[cleared(28, payment)]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,000.00");
        expect(rowValue("invoice.receipt.previous_advance")).toBe("200.00");
        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("500.00");
        expect(rowValue("invoice.receipt.total_due")).toBe("300.00");
        expect(screen.queryByText("invoice.receipt.advance_in_hand")).not.toBeInTheDocument();
    });

    // অগ্রিম পেমেন্ট ছাড়া অন্য বিলের সাথে একসাথে print করলে আগের মতো সাধারণ রসিদ ছাপে কি না যাচাই করি।
    it("Basic print mixing a cleared bill with an ordinary one: prints the usual receipt", () => {
        const payment = { received: 1000, previous_advance: 0, bill: 500, due: 0, advance_left: 500, invoices: ["INV-28"] };
        render(<InvoiceReceipt invoices={[cleared(28, payment), adjusted]} printSettings={basic} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,900.00");
        expect(rowValue("invoice.receipt.paid_and_discount_advance")).toBe("1,900.00");
    });

    // আগের অগ্রিমের লেখা ইংরেজি ও বাংলা দুই ফাইলেই আছে কি না যাচাই করি।
    it("Previous advance label: exists in both English and Bangla", () => {
        expect(en.invoice.receipt.previous_advance).toBeTruthy();
        expect(bn.invoice.receipt.previous_advance).toBeTruthy();
    });
});
