import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { InvoicePrintSettingsPage } from "@/components/settings/invoice-print-settings";
import {
    DEFAULT_INVOICE_PRINT_SETTINGS,
    type InvoicePrintSettings,
} from "@/components/invoices/invoice-print-config";

const permissionState = vi.hoisted(() => ({ allowed: new Set<string>() }));

const { queryState, mutateAsync } = vi.hoisted(() => ({
    queryState: {
        data: {
            success: true as const,
            data: {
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
                mode: "basic",
            } as InvoicePrintSettings,
        },
        isError: false,
        error: null,
        refetch: vi.fn(),
    },
    mutateAsync: vi.fn(async (payload: unknown) => payload),
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock("@/context/app-provider", () => ({
    useSettings: () => ({
        settings: {
            company: "VP Net",
            company_address: "Dhaka",
            company_phone: "22222222222",
        },
    }),
    usePermissions: () => ({
        hasPermission: (permission: string) => permissionState.allowed.has(permission),
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: () => queryState,
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({
        mutateAsync,
        isPending: false,
    }),
}));

const customReceipt = () => document.querySelector("[data-receipt-variant='custom']");
const basicReceipt = () => document.querySelector("[data-receipt-variant='basic']");
const originalReceipt = () => document.querySelector("[data-receipt-variant='original']");

describe("Invoice print settings page", () => {
    beforeAll(() => {
        Element.prototype.hasPointerCapture = () => false;
        Element.prototype.setPointerCapture = () => undefined;
        Element.prototype.releasePointerCapture = () => undefined;
        Element.prototype.scrollIntoView = () => undefined;
    });

    beforeEach(() => {
        queryState.data = {
            success: true,
            data: { ...DEFAULT_INVOICE_PRINT_SETTINGS },
        };
        mutateAsync.mockClear();
        mutateAsync.mockImplementation(async (payload: unknown) => payload);
        permissionState.allowed = new Set([
            "company-settings.access",
            "company-settings.edit",
            "company-settings.invoice-print",
        ]);
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows a no-permission notice without the invoice print permission»।
    it("Invoice print settings: shows a no-permission notice without the invoice print permission", () => {
        permissionState.allowed = new Set(["company-settings.access", "company-settings.edit"]);
        render(<InvoicePrintSettingsPage />);

        expect(screen.getByText("settings.common.no_permission")).toBeInTheDocument();
        expect(screen.queryByText("settings.invoice_print.original_preview")).not.toBeInTheDocument();
    });

    // "Include invoice due on print" সুইচ basic ও advanced দুই মোডেই থাকে, শুরুতে বন্ধ থাকে, চালু করলে প্রিভিউতে মোট বাকি দেখায় এবং সেভে true যায় কি না যাচাই করি।
    it("Invoice print settings - Include invoice due on print: is off by default in both modes, and turning it on previews the total due and saves it", async () => {
        const user = userEvent.setup();
        render(<InvoicePrintSettingsPage />);

        const dueSwitch = await screen.findByRole("switch", { name: "settings.invoice_print.flags.include_invoice_due" });
        expect(dueSwitch).not.toBeChecked();
        expect(basicReceipt()).toHaveTextContent("invoice.receipt.total_bill");
        expect(basicReceipt()).not.toHaveTextContent("1,550.00");

        await user.click(dueSwitch);
        expect(basicReceipt()).not.toHaveTextContent("invoice.receipt.total_bill");
        expect(basicReceipt()).toHaveTextContent("1,550.00");
        expect(basicReceipt()).toHaveTextContent("1,050.00");
        expect(originalReceipt()).not.toHaveTextContent("1,550");

        await user.click(screen.getByRole("radio", { name: "settings.invoice_print.modes.advanced" }));
        expect(screen.getByRole("switch", { name: "settings.invoice_print.flags.include_invoice_due" })).toBeChecked();
        expect(customReceipt()).toHaveTextContent("invoice.receipt.other_due:800");
        expect(customReceipt()).toHaveTextContent("invoice.receipt.total_due:1,050");

        await user.click(screen.getByRole("button", { name: "settings.invoice_print.save" }));
        expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ include_invoice_due: true, mode: "advanced" }));
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the original receipt fixed while the customized preview follows the draft»।
    it("Invoice print settings: keeps the original receipt fixed while the customized preview follows the draft", async () => {
        const user = userEvent.setup();
        render(<InvoicePrintSettingsPage />);

        expect(await screen.findByText("settings.invoice_print.original_preview")).toBeInTheDocument();
        expect(screen.getByText("settings.invoice_print.custom_preview")).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "settings.invoice_print.modes.basic" })).toBeChecked();
        expect(screen.queryByRole("switch", { name: "settings.invoice_print.flags.show_company_name" })).not.toBeInTheDocument();
        expect(screen.getByRole("switch", { name: "settings.invoice_print.flags.show_thank_you" })).toBeChecked();
        expect(screen.getByLabelText("settings.invoice_print.font_size")).toBeInTheDocument();
        expect(basicReceipt()).toHaveTextContent("VP Net");
        expect(basicReceipt()).toHaveTextContent("mahi");
        expect(basicReceipt()).toHaveTextContent("750.00");
        expect(basicReceipt()).toHaveTextContent("Five Hundred invoice.receipt.taka");
        expect(basicReceipt()).toHaveStyle({ fontSize: "28px", fontWeight: "700" });
        expect(originalReceipt()).toHaveTextContent("VP Net");
        expect(originalReceipt()).not.toHaveTextContent("670@01711000000");
        expect(customReceipt()).not.toBeInTheDocument();

        await user.click(screen.getByRole("switch", { name: "settings.invoice_print.flags.show_total_amount_in_words" }));
        expect(basicReceipt()).not.toHaveTextContent("Five Hundred Fifty");
        expect(originalReceipt()).not.toHaveTextContent("Five Hundred Fifty");

        await user.click(screen.getByRole("radio", { name: "settings.invoice_print.modes.advanced" }));

        expect(screen.getByRole("switch", { name: "settings.invoice_print.flags.show_company_name" })).toBeInTheDocument();
        expect(basicReceipt()).not.toBeInTheDocument();
        expect(originalReceipt()).toHaveTextContent("VP Net");
        expect(customReceipt()).toHaveTextContent("VP Net");
        expect(originalReceipt()).not.toHaveTextContent("Seven Hundred Fifty");
        expect(customReceipt()).not.toHaveTextContent("Seven Hundred Fifty");

        await user.click(screen.getByRole("switch", { name: "settings.invoice_print.flags.show_company_name" }));

        expect(originalReceipt()).toHaveTextContent("VP Net");
        expect(customReceipt()).not.toHaveTextContent("VP Net");
        expect(customReceipt()).toHaveTextContent("Dhaka");

        await user.clear(screen.getByLabelText("settings.invoice_print.font_size"));
        await user.type(screen.getByLabelText("settings.invoice_print.font_size"), "36");

        expect(customReceipt()).toHaveStyle({ fontSize: "36px", fontWeight: "700" });
        expect(originalReceipt()).not.toHaveStyle({ fontSize: "36px" });
        expect(originalReceipt()?.className).toContain("px-[16px]");
        expect(customReceipt()).toHaveStyle({ paddingLeft: "16px", paddingRight: "16px" });

        await user.click(screen.getByLabelText("settings.invoice_print.content_spacing"));
        await user.click(await screen.findByRole("option", { name: "settings.invoice_print.content_spacing_options.full" }));

        expect(customReceipt()).toHaveStyle({ paddingLeft: "0px", paddingRight: "0px" });
        expect(originalReceipt()?.className).toContain("px-[16px]");

        await user.click(screen.getByRole("button", { name: "settings.invoice_print.save" }));

        expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
            mode: "advanced",
            show_company_name: false,
            show_total_amount_in_words: false,
            font_size: 36,
            font_weight: 700,
            content_spacing: "full",
        }));
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «loads a saved payload without the receipt design and shows the design at its defaults»।
    it("Invoice print settings: loads a saved payload without the receipt design and shows the design at its defaults", async () => {
        const older: Record<string, unknown> = { ...DEFAULT_INVOICE_PRINT_SETTINGS };
        for (const key of ["language", "paper_width", "copies", "feed_lines", "divider", "thank_you_text"]) {
            delete older[key];
        }
        queryState.data = { success: true, data: older as InvoicePrintSettings };
        render(<InvoicePrintSettingsPage />);

        expect(await screen.findByText("settings.invoice_print.sections.paper")).toBeInTheDocument();
        expect(screen.getByRole("radio", { name: "settings.invoice_print.paper_options.58" })).toBeChecked();
        expect(screen.getByLabelText("settings.invoice_print.copies")).toHaveTextContent("settings.invoice_print.copies_count");
        expect(basicReceipt()?.className).toContain("w-[384px]");
        expect(screen.getByRole("button", { name: "settings.invoice_print.save" })).toBeDisabled();
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «previews the receipt design and sends every design key on save»।
    it("Invoice print settings: previews the receipt design and sends every design key on save", async () => {
        const user = userEvent.setup();
        render(<InvoicePrintSettingsPage />);

        await user.click(await screen.findByRole("radio", { name: "settings.invoice_print.paper_options.80" }));
        expect(basicReceipt()?.className).toContain("w-[576px]");
        expect(originalReceipt()?.className).toContain("w-[384px]");

        await user.click(screen.getByLabelText("settings.invoice_print.language"));
        await user.click(await screen.findByRole("option", { name: "settings.invoice_print.language_options.bn" }));

        await user.click(screen.getByLabelText("settings.invoice_print.divider"));
        await user.click(await screen.findByRole("option", { name: "settings.invoice_print.divider_options.dashed" }));
        expect(basicReceipt()?.querySelector("[data-receipt-rule]")?.className).toContain("border-dashed");

        await user.click(screen.getByLabelText("settings.invoice_print.font_family"));
        await user.click(await screen.findByRole("option", { name: "Baloo Da 2" }));
        expect(basicReceipt()?.getAttribute("style")).toContain("--receipt-font: var(--font-baloo-da-2)");

        await user.click(screen.getByLabelText("settings.invoice_print.size_company"));
        await user.click(await screen.findByRole("option", { name: "150%" }));
        expect(screen.getAllByText("VP Net")[1]).toHaveStyle({ fontSize: "42px" });

        await user.type(screen.getByLabelText("settings.invoice_print.thank_you_text"), "Thanks, see you next month");
        expect(basicReceipt()).toHaveTextContent("Thanks, see you next month");
        expect(originalReceipt()).toHaveTextContent("invoice.receipt.thank_you");
        await user.type(screen.getByLabelText("settings.invoice_print.header_note"), "Trade licence 12345");
        await user.type(screen.getByLabelText("settings.invoice_print.footer_note"), "Pay by the 10th");
        expect(basicReceipt()).toHaveTextContent("Trade licence 12345");
        expect(basicReceipt()).toHaveTextContent("Pay by the 10th");

        await user.click(screen.getByRole("radio", { name: "#1D4ED8" }));
        expect(screen.getAllByText("VP Net")[1]).toHaveStyle({ color: "#1D4ED8" });

        await user.click(screen.getByRole("switch", { name: "settings.invoice_print.show_logo" }));

        await user.click(screen.getByLabelText("settings.invoice_print.copies"));
        // The mocked t gives every option the same label: 1, 2, 3 copies in order.
        const copyOptions = await screen.findAllByRole("option", { name: "settings.invoice_print.copies_count" });
        expect(copyOptions).toHaveLength(3);
        await user.click(copyOptions[1]);

        await user.click(screen.getByRole("button", { name: "settings.invoice_print.save" }));

        expect(mutateAsync).toHaveBeenCalledTimes(1);
        const payload = mutateAsync.mock.calls[0]?.[0] as InvoicePrintSettings;
        expect(payload).toMatchObject({
            mode: "basic",
            language: "bn",
            paper_width: 80,
            font_family: "baloo_da_2",
            size_company: 150,
            size_totals: 100,
            size_footer: 100,
            line_spacing: "normal",
            divider: "dashed",
            header_align: "center",
            show_logo: true,
            logo_size: "medium",
            accent_color: "#1D4ED8",
            text_color: "#000000",
            header_note: "Trade licence 12345",
            thank_you_text: "Thanks, see you next month",
            footer_note: "Pay by the 10th",
            copies: 2,
            feed_lines: 6,
        });
        expect(Object.keys(payload).sort()).toEqual(Object.keys(DEFAULT_INVOICE_PRINT_SETTINGS).sort());
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the design controls read-only without the edit permission»।
    it("Invoice print settings: keeps the design controls read-only without the edit permission", async () => {
        permissionState.allowed = new Set(["company-settings.access", "company-settings.invoice-print"]);
        render(<InvoicePrintSettingsPage />);

        expect(await screen.findByRole("radio", { name: "settings.invoice_print.paper_options.80" })).toBeDisabled();
        expect(screen.getByLabelText("settings.invoice_print.thank_you_text")).toBeDisabled();
        expect(screen.getByRole("switch", { name: "settings.invoice_print.show_logo" })).toBeDisabled();
        expect(screen.getByLabelText("settings.invoice_print.copies")).toBeDisabled();
        expect(screen.queryByRole("button", { name: "settings.invoice_print.save" })).not.toBeInTheDocument();
    });

    // অ্যাপের সেটিংস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «resets the draft to the default configuration»।
    it("Invoice print settings: resets the draft to the default configuration", async () => {
        const user = userEvent.setup();
        render(<InvoicePrintSettingsPage />);

        await user.click(await screen.findByRole("switch", { name: "settings.invoice_print.flags.show_thank_you" }));
        expect(basicReceipt()).not.toHaveTextContent("invoice.receipt.thank_you");
        expect(originalReceipt()).toHaveTextContent("invoice.receipt.thank_you");

        await user.click(screen.getByRole("button", { name: "settings.invoice_print.reset" }));

        expect(mutateAsync).toHaveBeenCalledWith(DEFAULT_INVOICE_PRINT_SETTINGS);
        expect(basicReceipt()).toHaveTextContent("invoice.receipt.thank_you");
    });
});
