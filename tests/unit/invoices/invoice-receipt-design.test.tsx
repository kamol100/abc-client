import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import InvoiceReceipt from "@/components/invoices/invoice-receipt";
import {
    DEFAULT_INVOICE_PRINT_SETTINGS,
    InvoicePrintSettingsSchema,
    receiptFeedPx,
    receiptLineHeight,
    receiptLogoPx,
    receiptPaperWidthPx,
    type InvoicePrintSettings,
} from "@/components/invoices/invoice-print-config";
import type { InvoiceDetail } from "@/components/invoices/invoice-type";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: {
            getFixedT: (language: string) => (key: string) => `${language}:${key}`,
        },
    }),
}));

vi.mock("@/context/app-provider", () => ({
    useSettings: () => ({
        settings: {
            company: "VP Net",
            company_address: "Dhaka",
            company_phone: "22222222222",
            support_phone: "09666777888",
            logo: "https://cdn.example.test/logo.png",
        },
    }),
}));

const invoice = {
    id: 12,
    trackID: "INV-12",
    total_amount: 800,
    discount: 0,
    line_total_discount: 50,
    total_discount: 50,
    after_discount_amount: 750,
    amount_paid: 500,
    amount_due: 250,
    client: { id: 1, sid: 99, name: "Kamal", phone: "01700000000", pppoe_username: "kamal01" },
    lines: [
        { description: "Monthly package", amount: 800, quantity: 1, total_amount: 800, discount: 0 },
    ],
} as InvoiceDetail;

const secondInvoice = { ...invoice, id: 13, trackID: "INV-13" } as InvoiceDetail;

/** A payload from before the receipt design: none of its keys. */
const olderPayload = {
    mode: "advanced",
    show_company_name: true,
    show_company_address: true,
    show_company_phone: true,
    show_client_id: true,
    show_client_name: true,
    show_client_pppoe_id: true,
    show_client_phone: true,
    show_date_time: true,
    show_item_amount_header: true,
    show_total_amount_in_words: true,
    show_thank_you: true,
    show_company_support_number: true,
    font_size: 28,
    font_weight: 700,
    content_spacing: "standard",
};

const advanced = (overrides: Partial<InvoicePrintSettings> = {}): InvoicePrintSettings => ({
    ...DEFAULT_INVOICE_PRINT_SETTINGS,
    mode: "advanced",
    ...overrides,
});

const basic = (overrides: Partial<InvoicePrintSettings> = {}): InvoicePrintSettings => ({
    ...DEFAULT_INVOICE_PRINT_SETTINGS,
    mode: "basic",
    ...overrides,
});

const printedAt = new Date(2025, 9, 1, 15, 22);
const root = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-receipt-root]");

describe("Invoice print settings: receipt design keys", () => {
    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «parses an older payload without design keys to the default design»।
    it("Invoice print config: parses an older payload without design keys to the default design", () => {
        const parsed = InvoicePrintSettingsSchema.safeParse(olderPayload);

        expect(parsed.success).toBe(true);
        expect(parsed.data).toEqual({ ...DEFAULT_INVOICE_PRINT_SETTINGS, mode: "advanced" });
        expect(parsed.data).toMatchObject({
            language: "auto",
            paper_width: 58,
            font_family: "hind_siliguri",
            size_company: 100,
            size_totals: 100,
            size_footer: 100,
            line_spacing: "normal",
            divider: "solid",
            header_align: "center",
            show_logo: false,
            logo_size: "medium",
            accent_color: "#000000",
            text_color: "#000000",
            header_note: "",
            thank_you_text: "",
            footer_note: "",
            copies: 1,
            feed_lines: 6,
        });
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the saved design keys and rejects a value the server does not allow»।
    it("Invoice print config: keeps the saved design keys and rejects a value the server does not allow", () => {
        const saved = { ...olderPayload, paper_width: 80, copies: 3, accent_color: "#1D4ED8", footer_note: null };
        expect(InvoicePrintSettingsSchema.parse(saved)).toMatchObject({
            paper_width: 80,
            copies: 3,
            accent_color: "#1D4ED8",
            footer_note: "",
        });
        expect(InvoicePrintSettingsSchema.safeParse({ ...olderPayload, paper_width: 70 }).success).toBe(false);
        expect(InvoicePrintSettingsSchema.safeParse({ ...olderPayload, copies: 4 }).success).toBe(false);
        expect(InvoicePrintSettingsSchema.safeParse({ ...olderPayload, header_note: "x".repeat(121) }).success).toBe(false);
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «works out paper, logo, line and feed sizes like the app»।
    it("Invoice print config: works out paper, logo, line and feed sizes like the app", () => {
        expect(receiptPaperWidthPx(58)).toBe(384);
        expect(receiptPaperWidthPx(80)).toBe(576);
        expect(receiptLogoPx("small")).toBe(48);
        expect(receiptLogoPx("medium")).toBe(72);
        expect(receiptLogoPx("large")).toBe(104);
        expect(receiptLineHeight(28)).toBe(36);
        expect(receiptLineHeight(28, "tight")).toBe(32);
        expect(receiptLineHeight(28, "loose")).toBe(43);
        expect(receiptFeedPx(6)).toBe(180);
    });
});

describe("Invoice receipt: receipt design", () => {
    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «prints the advanced receipt as before when every design key is at its default»।
    it("Invoice receipt: prints the advanced receipt as before when every design key is at its default", () => {
        const { container } = render(<InvoiceReceipt invoices={[invoice, secondInvoice]} printSettings={advanced()} />);
        const receipt = root(container);

        expect(receipt?.className).toContain("w-[384px]");
        expect(receipt).toHaveStyle({ fontSize: "28px", fontWeight: "700", lineHeight: "36px" });
        expect(receipt?.style.getPropertyValue("--receipt-font")).toBe("");
        expect(receipt?.style.color).toBe("");
        expect(receipt).toHaveAttribute("data-receipt-line-height", "36");
        expect(container.querySelector("[data-receipt-items-head]")?.className).toContain("border-b-[3px] border-solid border-black");
        expect(container.querySelector(".invoice-group-separator")?.className).toContain("border-t-[3px] border-solid border-black");
        expect(container.querySelector("[data-receipt-summary]")?.className).toContain("border-t-[3px] border-solid border-black");
        expect(container.querySelectorAll("[style*='border-color']")).toHaveLength(0);
        expect(screen.getByText("VP Net")).not.toHaveAttribute("style");
        expect(screen.getByText("VP Net").parentElement?.className).toContain("text-center");
        expect(screen.getByText("invoice.receipt.thank_you")).toBeInTheDocument();
        expect(screen.getByText("invoice.receipt.sub_total:")).not.toHaveAttribute("style");
        expect(container.querySelector("img")).toBeNull();
        expect(container.querySelector("[data-receipt-header-note]")).toBeNull();
        expect(container.querySelector("[data-receipt-footer-note]")).toBeNull();
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «prints the basic receipt as before when every design key is at its default»।
    it("Invoice receipt: prints the basic receipt as before when every design key is at its default", () => {
        const { container } = render(
            <InvoiceReceipt invoices={[invoice]} printSettings={basic()} printedAt={printedAt} />,
        );

        expect(root(container)?.className).toContain("w-[384px]");
        expect(root(container)).toHaveStyle({ lineHeight: "36px" });
        expect(screen.getByText("VP Net")).toHaveStyle({ fontSize: "28px", lineHeight: "34px" });
        expect(screen.getByText("VP Net").style.color).toBe("");
        expect(screen.getByText("Dhaka")).toHaveStyle({ fontSize: "17px", lineHeight: "20px" });
        expect(screen.getByText("invoice.receipt.total_bill")).toHaveStyle({ fontSize: "21px", lineHeight: "25px" });
        expect(screen.getByText("800.00")).toHaveStyle({ fontSize: "22px", lineHeight: "26px" });
        expect(screen.getByText("invoice.receipt.thank_you")).toHaveStyle({ fontSize: "20px", lineHeight: "24px" });
        expect(container.querySelector("[data-receipt-rule]")?.className).toContain("border-b-2 border-black border-solid");
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «draws a 576-dot receipt on 80mm paper»।
    it("Invoice receipt: draws a 576-dot receipt on 80mm paper", () => {
        const { container, rerender } = render(
            <InvoiceReceipt invoices={[invoice]} printSettings={advanced({ paper_width: 80 })} />,
        );

        expect(root(container)?.className).toContain("w-[576px]");
        expect(root(container)?.className).not.toContain("w-[384px]");
        expect(root(container)).toHaveAttribute("data-receipt-paper-width", "576");

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={basic({ paper_width: 80 })} />);
        expect(root(container)?.className).toContain("w-[576px]");
        expect(root(container)).toHaveAttribute("data-receipt-paper-width", "576");

        rerender(<InvoiceReceipt invoices={[invoice]} />);
        expect(root(container)?.className).toContain("w-[384px]");
        expect(root(container)).not.toHaveAttribute("data-receipt-paper-width");
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «prints the company's own header, thank-you and footer lines»।
    it("Invoice receipt: prints the company's own header, thank-you and footer lines", () => {
        const own = {
            header_note: "  Trade licence 12345  ",
            thank_you_text: "Thanks for staying with us",
            footer_note: "Pay by the 10th",
        };
        const { container, rerender } = render(
            <InvoiceReceipt invoices={[invoice]} printSettings={advanced(own)} />,
        );

        expect(screen.getByText("Trade licence 12345")).toHaveAttribute("data-receipt-header-note");
        expect(screen.getByText("Dhaka").compareDocumentPosition(screen.getByText("Trade licence 12345")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByText("Thanks for staying with us")).toBeInTheDocument();
        expect(screen.queryByText("invoice.receipt.thank_you")).not.toBeInTheDocument();
        expect(screen.getByText("Pay by the 10th")).toHaveAttribute("data-receipt-footer-note");
        expect(screen.getByText("Pay by the 10th").previousElementSibling).toHaveTextContent("common.help: 09666777888");

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={basic(own)} printedAt={printedAt} />);
        expect(screen.getByText("Trade licence 12345")).toHaveAttribute("data-receipt-header-note");
        expect(screen.getByText("Trade licence 12345").nextElementSibling).toHaveTextContent("INV-12 / October-1, 2025 3:22pm");
        expect(screen.getByText("Thanks for staying with us")).toBeInTheDocument();
        expect(screen.getByText("Pay by the 10th")).toHaveStyle({ fontSize: "17px", fontWeight: "400" });

        // The footer shows for the company's last line alone.
        rerender(
            <InvoiceReceipt
                invoices={[invoice]}
                printSettings={advanced({
                    footer_note: "Pay by the 10th",
                    show_thank_you: false,
                    show_total_amount_in_words: false,
                    show_company_support_number: false,
                })}
            />,
        );
        expect(container.querySelector("[data-receipt-footer-note]")).toHaveTextContent("Pay by the 10th");
        expect(screen.queryByText(/09666777888/)).not.toBeInTheDocument();

        // A blank thank-you text keeps the usual line.
        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={advanced({ thank_you_text: "   " })} />);
        expect(screen.getByText("invoice.receipt.thank_you")).toBeInTheDocument();
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «draws dashed rules or none at all»।
    it("Invoice receipt: draws dashed rules or none at all", () => {
        const { container, rerender } = render(
            <InvoiceReceipt invoices={[invoice, secondInvoice]} printSettings={advanced({ divider: "dashed" })} />,
        );
        const head = () => container.querySelector("[data-receipt-items-head]")?.className ?? "";
        const separator = () => container.querySelector(".invoice-group-separator")?.className ?? "";
        const summary = () => container.querySelector("[data-receipt-summary]")?.className ?? "";

        expect(head()).toContain("border-dashed");
        expect(head()).toContain("border-b-[3px]");
        expect(separator()).toContain("border-dashed");
        expect(summary()).toContain("border-dashed");
        expect(container.innerHTML).not.toContain("border-solid");

        rerender(<InvoiceReceipt invoices={[invoice, secondInvoice]} printSettings={advanced({ divider: "none" })} />);
        expect(head()).not.toContain("border-b-[3px]");
        expect(separator()).not.toContain("border-t-[3px]");
        expect(summary()).not.toContain("border-t-[3px]");
        expect(container.innerHTML).not.toContain("[3px]");
        // The space around a rule stays.
        expect(head()).toContain("py-[8px]");

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={basic({ divider: "dashed" })} />);
        expect(container.querySelector("[data-receipt-rule]")?.className).toContain("border-dashed");

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={basic({ divider: "none" })} />);
        expect(container.querySelector("[data-receipt-rule]")?.className).not.toContain("border-b-2");
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «prints the labels in the chosen language whatever the page language is»।
    it("Invoice receipt: prints the labels in the chosen language whatever the page language is", () => {
        const { container, rerender } = render(
            <InvoiceReceipt invoices={[invoice]} printSettings={basic({ language: "bn" })} printedAt={printedAt} />,
        );

        expect(root(container)).toHaveAttribute("data-receipt-language", "bn");
        expect(screen.getByText("bn:invoice.receipt.total_bill")).toBeInTheDocument();
        expect(screen.getByText("bn:invoice.receipt.thank_you")).toBeInTheDocument();
        expect(screen.queryByText("invoice.receipt.total_bill")).not.toBeInTheDocument();

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={advanced({ language: "en" })} />);
        expect(screen.getByText("en:invoice.receipt.sub_total:")).toBeInTheDocument();
        expect(screen.getByText("en:invoice.receipt.item")).toBeInTheDocument();

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={advanced()} />);
        expect(screen.getByText("invoice.receipt.sub_total:")).toBeInTheDocument();

        // The original receipt follows the page.
        rerender(<InvoiceReceipt invoices={[invoice]} />);
        expect(screen.getByText("invoice.receipt.sub_total:")).toBeInTheDocument();
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «scales the company name, totals and footer and spaces lines as set»।
    it("Invoice receipt: scales the company name, totals and footer and spaces lines as set", () => {
        const sized = { size_company: 150, size_totals: 50, size_footer: 200, line_spacing: "loose" as const };
        const { container, rerender } = render(
            <InvoiceReceipt invoices={[invoice]} printSettings={advanced(sized)} />,
        );

        expect(root(container)).toHaveStyle({ lineHeight: "43px" });
        expect(screen.getByText("VP Net")).toHaveStyle({ fontSize: "42px", lineHeight: "65px" });
        expect(screen.getByText("invoice.receipt.sub_total:")).toHaveStyle({ fontSize: "14px", lineHeight: "22px" });
        expect(screen.getByText("invoice.receipt.thank_you")).toHaveStyle({ fontSize: "56px", lineHeight: "86px" });
        expect(screen.getByText("INV-12: Monthly package 1x800")).not.toHaveAttribute("style");

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={basic({ ...sized, line_spacing: "tight" })} printedAt={printedAt} />);
        expect(root(container)).toHaveStyle({ lineHeight: "32px" });
        expect(screen.getByText("VP Net")).toHaveStyle({ fontSize: "42px", lineHeight: "45px" });
        expect(screen.getByText("invoice.receipt.total_bill")).toHaveStyle({ fontSize: "11px" });
        expect(screen.getByText("invoice.receipt.thank_you")).toHaveStyle({ fontSize: "40px" });
    });

    // রসিদের ডিজাইন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «colours, aligns, sets the typeface and shows the logo as set»।
    it("Invoice receipt: colours, aligns, sets the typeface and shows the logo as set", () => {
        const design = {
            accent_color: "#1D4ED8",
            text_color: "#374151",
            header_align: "left" as const,
            font_family: "noto_serif_bengali" as const,
            show_logo: true,
            logo_size: "large" as const,
        };
        const { container, rerender } = render(
            <InvoiceReceipt invoices={[invoice]} printSettings={advanced(design)} />,
        );
        const receipt = root(container);

        expect(receipt?.style.getPropertyValue("--receipt-font")).toBe("var(--font-noto-serif-bengali)");
        expect(receipt).toHaveStyle({ color: "#374151" });
        expect(receipt).toHaveAttribute("data-receipt-font-family", "noto_serif_bengali");
        expect(screen.getByText("VP Net")).toHaveStyle({ color: "#1D4ED8" });
        expect(screen.getByText("VP Net").parentElement?.className).toContain("text-left");
        expect(screen.getByText("invoice.receipt.total:")).toHaveStyle({ color: "#1D4ED8" });
        expect(container.querySelector("[data-receipt-summary]")).toHaveStyle({ borderColor: "#1D4ED8" });
        expect(container.querySelector("[data-receipt-items-head]")?.className).not.toContain("text-black");
        const logo = container.querySelector("img");
        expect(logo).toHaveAttribute("src", "https://cdn.example.test/logo.png");
        expect(logo).toHaveStyle({ height: "104px" });
        expect(container.querySelector("[data-receipt-logo]")?.className).toContain("justify-start");

        rerender(<InvoiceReceipt invoices={[invoice]} printSettings={basic(design)} printedAt={printedAt} />);
        expect(screen.getByText("VP Net")).toHaveStyle({ color: "#1D4ED8" });
        expect(screen.getByText("invoice.receipt.total_due")).toHaveStyle({ color: "#1D4ED8" });
        expect(screen.getByText("250.00")).toHaveStyle({ color: "#1D4ED8" });
        expect(container.querySelector("[data-receipt-rule]")).toHaveStyle({ borderColor: "#1D4ED8" });
        expect(container.querySelector("img")).toHaveStyle({ height: "104px" });

        // The original receipt draws none of it.
        rerender(<InvoiceReceipt invoices={[invoice]} />);
        expect(container.querySelector("img")).toBeNull();
        expect(screen.getByText("VP Net").style.color).toBe("");
    });
});
