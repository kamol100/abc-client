import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import InvoiceRowActions from "@/components/invoices/invoice-row-actions";
import type { InvoiceRow } from "@/components/invoices/invoice-type";

const useFetch = vi.fn();

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: "en" },
    }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({
        hasPermission: (name: string) =>
            ["invoices.show", "invoices.pay", "invoices.edit", "invoices.delete"].includes(name),
    }),
}));

vi.mock("@/app/actions", () => ({
    useFetch: (...args: unknown[]) => useFetch(...args),
}));

vi.mock("@/components/invoices/invoice-print-dialog", () => ({
    default: () => null,
}));

vi.mock("@/components/invoices/invoice-view-dialog", () => ({
    default: ({ open }: { open: boolean }) => (open ? <div>invoice-view-open</div> : null),
}));

vi.mock("@/components/delete-modal", () => ({
    DeleteModal: () => null,
}));

const dueInvoice = {
    id: 12,
    uuid: "invoice-uuid",
    status: "due",
    trackID: "16398",
} as InvoiceRow;

describe("InvoiceRowActions view", () => {
    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «opens the invoice view without starting a payment»।
    it("Invoice row actions view: opens the invoice view without starting a payment", async () => {
        const user = userEvent.setup();
        useFetch.mockReset();

        render(<InvoiceRowActions invoice={dueInvoice} />);

        await user.click(screen.getByRole("button", { name: "invoice.actions.view" }));

        // The dialog mounts closed and opens on the next frame.
        expect(await screen.findByText("invoice-view-open")).toBeInTheDocument();
        expect(useFetch).not.toHaveBeenCalled();
        expect(screen.getByRole("button", { name: "invoice.actions.pay" })).toBeInTheDocument();
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps view available after the invoice is paid»।
    it("Invoice row actions view: keeps view available after the invoice is paid", () => {
        render(<InvoiceRowActions invoice={{ ...dueInvoice, status: "paid" }} />);

        expect(screen.getByRole("button", { name: "invoice.actions.view" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "invoice.actions.print" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "invoice.actions.pay" })).not.toBeInTheDocument();
    });

    // অগ্রিম (wallet) থেকে আংশিক কাটা বিল due থাকলেও print বোতাম দেখায়, আর অগ্রিম ছাড়া due বিলে দেখায় না, যাচাই করি।
    it("Invoice row actions print: shows print on a due bill that used the advance, hides it on a plain due bill", () => {
        const { unmount } = render(<InvoiceRowActions invoice={{ ...dueInvoice, advance_amount: 200 }} />);
        expect(screen.getByRole("button", { name: "invoice.actions.print" })).toBeInTheDocument();
        unmount();

        render(<InvoiceRowActions invoice={dueInvoice} />);
        expect(screen.queryByRole("button", { name: "invoice.actions.print" })).not.toBeInTheDocument();
    });
});
