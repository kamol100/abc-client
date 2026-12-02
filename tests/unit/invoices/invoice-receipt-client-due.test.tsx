import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import InvoiceReceipt from "@/components/invoices/invoice-receipt";
import {
    DEFAULT_INVOICE_PRINT_SETTINGS,
    InvoicePrintSettingsSchema,
} from "@/components/invoices/invoice-print-config";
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

/** A 1,000 bill with one payment of 500. */
const invoice = {
    id: 10,
    trackID: "INV10",
    total_amount: 1000,
    discount: 0,
    line_total_discount: 0,
    total_discount: 0,
    after_discount_amount: 1000,
    amount_paid: 500,
    amount_due: 500,
    last_payment_amount: 500,
    client,
    lines: [{ description: "Internet bill", amount: 1000, quantity: 1, total_amount: 1000, discount: 0 }],
} as InvoiceDetail;

const basic = (on: boolean) => ({ ...DEFAULT_INVOICE_PRINT_SETTINGS, mode: "basic" as const, include_invoice_due: on });
const advanced = (on: boolean) => ({ ...DEFAULT_INVOICE_PRINT_SETTINGS, mode: "advanced" as const, include_invoice_due: on });

const rowValue = (label: string) => screen.getByText(label).parentElement?.lastElementChild?.textContent;
/** The amounts of every row with this label, top to bottom. */
const rowValues = (label: string) =>
    screen.getAllByText(label).map((node) => node.parentElement?.lastElementChild?.textContent);

describe("Invoice receipt with the client's other unpaid invoices", () => {
    // সেটিং চালু থাকলে basic print-এ প্রথম সারিতে মোট বাকি 2000 (ইনভয়েসের তালিকা ছাড়া), পরিশোধ 500, শেষে মোট বাকি 1500 দেখায় কি না যাচাই করি।
    it("Basic print, setting on, 1,000 bill paid 500 with 800 and 200 unpaid: shows total due 2,000 without an invoice list, paid 500, total due 1,500", () => {
        render(<InvoiceReceipt invoices={[invoice]} printSettings={basic(true)} otherDue={[800, 200]} />);

        expect(rowValues("invoice.receipt.total_due")).toEqual(["2,000.00", "1,500.00"]);
        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("500.00");
        expect(screen.queryByText("invoice.receipt.total_bill")).not.toBeInTheDocument();
        expect(document.querySelector("[data-receipt-root]")).not.toHaveTextContent("800");
    });

    // সেটিং বন্ধ থাকলে অন্য ইনভয়েসের বাকি পাঠালেও basic print আগের মতোই থাকে কি না যাচাই করি।
    it("Basic print, setting off: keeps total bill 1,000, paid 500, total due 500 even when other dues are passed", () => {
        render(<InvoiceReceipt invoices={[invoice]} printSettings={basic(false)} otherDue={[800, 200]} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,000.00");
        expect(rowValue("invoice.receipt.paid_and_discount")).toBe("500.00");
        expect(rowValues("invoice.receipt.total_due")).toEqual(["500.00"]);
    });

    // সেটিং চালু কিন্তু ক্লায়েন্টের অন্য কোনো বাকি না থাকলে basic print আগের মতোই থাকে কি না যাচাই করি।
    it("Basic print, setting on, no other unpaid invoice: keeps total bill 1,000 and total due 500", () => {
        render(<InvoiceReceipt invoices={[invoice]} printSettings={basic(true)} otherDue={[]} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,000.00");
        expect(rowValue("invoice.receipt.total_due")).toBe("500.00");
    });

    // সেটিং চালু থাকলে advanced print-এ এই ইনভয়েসের বাকির নিচে অন্যান্য বাকি 1000 ও মোট বাকি 1500 দেখায় কি না যাচাই করি।
    it("Advanced print, setting on, 800 and 200 unpaid elsewhere: adds other due 1,000 without an invoice list and total due 1,500", () => {
        const { container } = render(
            <InvoiceReceipt invoices={[invoice]} printSettings={advanced(true)} otherDue={[800, 200]} />,
        );

        expect(rowValue("invoice.receipt.due:")).toBe("500");
        expect(rowValue("invoice.receipt.other_due:")).toBe("1,000");
        expect(container.querySelector("[data-receipt-summary]")).not.toHaveTextContent("800");
        expect(rowValue("invoice.receipt.total_due:")).toBe("1,500");
    });

    // সেটিং বন্ধ থাকলে advanced print-এ অন্যান্য বাকি বা মোট বাকির সারি যোগ হয় না কি না যাচাই করি।
    it("Advanced print, setting off: adds no other due or total due row", () => {
        render(<InvoiceReceipt invoices={[invoice]} printSettings={advanced(false)} otherDue={[800, 200]} />);

        expect(rowValue("invoice.receipt.due:")).toBe("500");
        expect(screen.queryByText("invoice.receipt.other_due:")).not.toBeInTheDocument();
        expect(screen.queryByText("invoice.receipt.total_due:")).not.toBeInTheDocument();
    });

    // পুরনো সেভ করা সেটিংয়ে নতুন কী না থাকলে সেটিং বন্ধ ধরা হয় কি না যাচাই করি।
    it("Saved settings without the new key: the invoice due stays off", () => {
        const { include_invoice_due: _omitted, ...older } = DEFAULT_INVOICE_PRINT_SETTINGS;

        expect(InvoicePrintSettingsSchema.parse(older).include_invoice_due).toBe(false);
        expect(DEFAULT_INVOICE_PRINT_SETTINGS.include_invoice_due).toBe(false);
    });

    // নতুন লেখাগুলো ইংরেজি ও বাংলা দুই ভাষার ফাইলেই আছে কি না যাচাই করি।
    it("Translations: the new receipt and setting texts exist in English and Bengali", () => {
        for (const lang of [en, bn]) {
            expect(lang.invoice.receipt.other_due).toBeTruthy();
            expect(lang.settings.invoice_print.flags.include_invoice_due).toBeTruthy();
            expect(lang.settings.invoice_print.include_invoice_due_hint).toBeTruthy();
        }
    });
});
