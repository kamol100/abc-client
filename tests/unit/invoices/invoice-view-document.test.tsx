import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InvoiceViewDocument } from "@/components/invoices/invoice-view-document";
import { buildInvoiceViewModel, formatInvoiceAmount, formatInvoiceCount, formatInvoiceDigits } from "@/components/invoices/invoice-view-model";

const i18nState = vi.hoisted(() => ({ language: "en" }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: i18nState.language },
    }),
}));

const note = "Customer will pick up the parcel from Moulvibazar.\nGate code 4412.";

const model = buildInvoiceViewModel({
    trackID: "16398",
    create_date: "26-Oct-26",
    status: "due",
    note,
    total_amount: 2200,
    discount: 0,
    line_total_discount: 0,
    after_discount_amount: 2260,
    amount_paid: 0,
    amount_due: 2260,
    client: {
        sid: "501",
        name: "Mijanur Rahman Chowdhury",
        current_address: "Sunargoan PO-Munshi Bazar",
        phone: "01738110896",
    },
    lines: [
        { description: "Baby Hijab Lavender", quantity: 1, amount: 590, total_amount: 590, discount: 0 },
        { description: "Red pookie flannel set", quantity: 2, amount: 805, total_amount: 1610, discount: 0 },
    ],
}, {
    company: "Muniba & Mom",
    address: "Banasree, Dhaka",
    phone: "01877 688 699",
});

describe("InvoiceViewDocument", () => {
    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the invoice, the full note, and the payable total»।
    it("Invoice view document: shows the invoice, the full note, and the payable total", () => {
        expect(model).not.toBeNull();
        if (!model) return;

        render(<InvoiceViewDocument model={model} />);

        expect(screen.getByRole("heading", { name: "invoice.view.heading" })).toBeInTheDocument();
        expect(screen.getByText("16398")).toBeInTheDocument();
        expect(screen.getByText("Baby Hijab Lavender")).toBeInTheDocument();
        expect(screen.getByText("Red pookie flannel set")).toBeInTheDocument();
        expect(screen.getAllByText("Muniba & Mom").length).toBeGreaterThan(0);
        expect(screen.getByText("Mijanur Rahman Chowdhury")).toBeInTheDocument();
        expect(screen.getAllByText(formatInvoiceAmount(2260)).length).toBeGreaterThan(0);
        expect(document.querySelector("[data-invoice-note]")?.textContent).toBe(note);
        expect(screen.getByText("invoice.note.label:")).toBeInTheDocument();
        expect(screen.queryByText("invoice.discount.label")).not.toBeInTheDocument();
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «omits the note block when the invoice has no note»।
    it("Invoice view document: omits the note block when the invoice has no note", () => {
        const withoutNote = buildInvoiceViewModel({
            trackID: "10",
            status: "paid",
            total_amount: 100,
            after_discount_amount: 80,
            discount: 20,
            amount_paid: 80,
            amount_due: 0,
            lines: [{ description: "Package", quantity: 1, amount: 100, total_amount: 100, discount: 0 }],
        }, { company: "ISP" });

        expect(withoutNote).not.toBeNull();
        if (!withoutNote) return;

        render(<InvoiceViewDocument model={withoutNote} />);

        expect(screen.queryByText("invoice.note.label:")).not.toBeInTheDocument();
        expect(document.querySelector("[data-invoice-note]")).toBeNull();
        expect(screen.getByText("invoice.discount.label")).toBeInTheDocument();
        expect(screen.getByText(formatInvoiceAmount(20))).toBeInTheDocument();
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows Bangla digits for amounts and quantities»।
    it("Invoice view document: shows Bangla digits for amounts and quantities", () => {
        expect(model).not.toBeNull();
        if (!model) return;

        i18nState.language = "bn";
        render(<InvoiceViewDocument model={model} />);

        expect(screen.getAllByText(formatInvoiceAmount(2260, "bn")).length).toBeGreaterThan(0);
        expect(screen.getByText(formatInvoiceAmount(1610, "bn"))).toBeInTheDocument();
        expect(screen.getByText(formatInvoiceCount(2, "bn"))).toBeInTheDocument();
        expect(screen.getByText(formatInvoiceDigits("501", "bn"))).toBeInTheDocument();
        i18nState.language = "en";
    });

    // ডিসকাউন্ট সারির নিচে কে ডিসকাউন্ট দিয়েছেন তা দেখায়, প্রিন্টে লুকানো থাকে; রেকর্ড না থাকলে তালিকা দেখায় না কি না যাচাই করি।
    it("Invoice view document: shows who applied each discount under the discount row, hidden in print", () => {
        const source = { trackID: "INV-9", total_amount: 1000, discount: 150, after_discount_amount: 850 };
        const withDiscounts = buildInvoiceViewModel({
            ...source,
            discounts: [
                { amount: 100, applied_by: "Karim", applied_at: "2026-12-30T10:15:00+06:00" },
                { amount: 50, applied_by: "Rina", applied_at: "2026-12-31T09:00:00+06:00" },
            ],
        });
        const without = buildInvoiceViewModel(source);
        if (!withDiscounts || !without) throw new Error("the invoice fixture did not build a view model");

        const { unmount } = render(<InvoiceViewDocument model={withDiscounts} />);
        const list = document.querySelector("[data-invoice-discount-by]");
        expect(list?.querySelectorAll("li")).toHaveLength(2);
        expect(list).toHaveClass("print:hidden");
        unmount();

        render(<InvoiceViewDocument model={without} />);
        expect(screen.getByText("invoice.discount.label")).toBeInTheDocument();
        expect(document.querySelector("[data-invoice-discount-by]")).toBeNull();
    });
});
