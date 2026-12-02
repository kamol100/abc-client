import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InvoicePrintDialog from "@/components/invoices/invoice-print-dialog";
import { DEFAULT_INVOICE_PRINT_SETTINGS } from "@/components/invoices/invoice-print-config";
import type { InvoiceDetail } from "@/components/invoices/invoice-type";

const state = vi.hoisted(() => ({
    pathname: "/invoices",
    includeDue: false,
    useFetch: vi.fn(),
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));

vi.mock("@/context/app-provider", () => ({
    useSettings: () => ({ settings: { company: "VP Net" } }),
}));

vi.mock("@/app/actions", () => ({ useFetch: state.useFetch }));

vi.mock("@/hooks/use-api-query", () => ({
    default: () => ({
        data: {
            success: true,
            data: { ...DEFAULT_INVOICE_PRINT_SETTINGS, include_invoice_due: state.includeDue },
        },
        isLoading: false,
        isError: false,
        error: null,
    }),
}));

vi.mock("html2canvas", () => ({ default: vi.fn(async () => document.createElement("canvas")) }));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? <div>{children}</div> : null),
}));

/** A 1,000 bill with one payment of 500, as an invoice list row gives it. */
const invoice = {
    uuid: "invoice-1",
    trackID: "INV10",
    total_amount: 1000,
    discount: 0,
    line_total_discount: 0,
    total_discount: 0,
    after_discount_amount: 1000,
    amount_paid: 500,
    amount_due: 500,
    last_payment_amount: 500,
    client: { id: 1, uuid: "client-1", sid: 99, name: "Kamal" },
    lines: [{ description: "Internet bill", amount: 1000, quantity: 1, total_amount: 1000, discount: 0 }],
} as InvoiceDetail;

const dueItem = (uuid: string, total: number, paid: number) => ({
    uuid,
    trackID: uuid.toUpperCase(),
    after_discount_amount: total,
    amount_paid: paid,
    total_amount: total,
    discount: 0,
    line_total_discount: 0,
});

const openDialog = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <QueryClientProvider client={client}>
            <InvoicePrintDialog invoices={[invoice]} open onOpenChange={() => undefined} />
        </QueryClientProvider>,
    );
};

const receipt = () => document.querySelector("[data-receipt-root]");

describe("Invoice print dialog and the client's other unpaid invoices", () => {
    beforeEach(() => {
        state.pathname = "/invoices";
        state.includeDue = false;
        state.useFetch.mockReset();
        state.useFetch.mockResolvedValue({
            success: true,
            data: {
                // The printed invoice is still partly unpaid, so the API lists it too.
                invoiceDue: [dueItem("invoice-1", 1000, 500), dueItem("invoice-2", 800, 0), dueItem("invoice-3", 500, 300)],
            },
        });
    });

    // সেটিং বন্ধ থাকলে প্রিন্ট ডায়ালগ বাকির API ডাকে না এবং রিসিট আগের মতোই থাকে কি না যাচাই করি।
    it("Staff print, setting off: does not load the client's due and prints total bill 1,000 with total due 500", async () => {
        openDialog();

        await waitFor(() => expect(receipt()).toHaveTextContent("invoice.receipt.total_bill"));
        expect(receipt()).toHaveTextContent("500.00");
        expect(receipt()).not.toHaveTextContent("1,500.00");
        expect(state.useFetch).not.toHaveBeenCalled();
    });

    // সেটিং চালু থাকলে ডায়ালগ ক্লায়েন্টের বাকি ইনভয়েস এনে, প্রিন্ট হওয়া ইনভয়েস একবারই গুনে, মোট বাকি 1500 দেখায় কি না যাচাই করি।
    it("Staff print, setting on: loads the client's unpaid invoices, counts the printed one once, and prints total due 1,500", async () => {
        state.includeDue = true;
        openDialog();

        await waitFor(() => expect(receipt()).toHaveTextContent("2,000.00"));
        expect(receipt()).not.toHaveTextContent("invoice.receipt.total_bill");
        expect(receipt()).toHaveTextContent("1,500.00");
        expect(state.useFetch).toHaveBeenCalledTimes(1);
        expect(state.useFetch).toHaveBeenCalledWith({ url: "/invoice-due/invoice-1" });
    });

    // বাকির তথ্য আনা ব্যর্থ হলে ভুল অঙ্কের রিসিট না দেখিয়ে এরর দেখায় কি না যাচাই করি।
    it("Staff print, setting on, due cannot be loaded: shows an error and no receipt", async () => {
        state.includeDue = true;
        state.useFetch.mockResolvedValue({ success: false, data: { message: "Invoice not found" } });
        openDialog();

        await waitFor(() => expect(screen.getByText(/Invoice not found|common\.failed_to_load_data/)).toBeInTheDocument());
        expect(receipt()).not.toBeInTheDocument();
    });

    // ক্লায়েন্ট পোর্টালে সেটিং চালু থাকলেও রিসিট আগের মতোই থাকে এবং বাকির API ডাকা হয় না কি না যাচাই করি।
    it("Client portal print, setting on: keeps the receipt as it was and does not load the due", async () => {
        state.includeDue = true;
        state.pathname = "/client/invoices";
        openDialog();

        await waitFor(() => expect(receipt()).toHaveTextContent("invoice.receipt.total_bill"));
        expect(receipt()).not.toHaveTextContent("1,500.00");
        expect(state.useFetch).not.toHaveBeenCalled();
    });
});
