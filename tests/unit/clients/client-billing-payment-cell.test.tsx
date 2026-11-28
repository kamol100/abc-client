import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientBillingPaymentCell from "@/components/clients/client-billing-payment-cell";
import { ClientRow, InvoiceDueItem } from "@/components/clients/client-type";

const dialogModule = vi.hoisted(() => ({
    imports: 0,
    pending: null as Promise<void> | null,
}));

const permissions = vi.hoisted(() => ({
    canPay: true,
}));

const useFetch = vi.hoisted(() => vi.fn());

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock("@/app/actions", () => ({
    useFetch,
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({
        hasPermission: (name: string) => permissions.canPay && name === "invoices.pay",
    }),
}));

vi.mock("@/components/display-count", () => ({
    default: ({ amount }: { amount: number }) => <span>{amount}</span>,
}));

vi.mock("@/components/invoices/bulk-invoice-pay-dialog", async () => {
    if (dialogModule.pending) await dialogModule.pending;
    dialogModule.imports += 1;
    return {
        default: ({
            open,
            onOpenChange,
            invoiceDue,
        }: {
            open: boolean;
            onOpenChange: (open: boolean) => void;
            invoiceDue: InvoiceDueItem[];
        }) => (
            <div data-testid="pay-dialog" data-open={String(open)}>
                <button type="button" onClick={() => onOpenChange(false)}>
                    close-pay
                </button>
                {invoiceDue.map((item) => item.uuid).join(",")}
            </div>
        ),
    };
});

const client = {
    status: 1,
    name: "Kamal",
    billing_term: "prepaid",
    payment_deadline: "20",
    invoiceDue: [{ uuid: "inv-1", total_amount: 150, after_discount_amount: 150, amount_paid: 0 } as InvoiceDueItem],
} as ClientRow;

describe("ClientBillingPaymentCell payment action", () => {
    beforeEach(() => {
        dialogModule.imports = 0;
        dialogModule.pending = null;
        permissions.canPay = true;
        useFetch.mockReset();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the due amount and loads payment only after the icon is clicked»।
    it("Client billing payment cell: shows the due amount and loads payment only after the icon is clicked", async () => {
        let releaseDialog!: () => void;
        dialogModule.pending = new Promise<void>((resolve) => {
            releaseDialog = resolve;
        });

        render(<ClientBillingPaymentCell client={client} />);

        expect(screen.getByText("150")).toBeInTheDocument();
        expect(screen.getByText("prepaid")).toBeInTheDocument();
        expect(screen.getByText("client.table.deadline: 20")).toBeInTheDocument();
        const payButton = screen.getByRole("button", { name: "client.actions.pay" });
        expect(payButton.querySelector(".animate-spin")).not.toBeInTheDocument();
        expect(screen.queryByTestId("pay-dialog")).not.toBeInTheDocument();
        expect(dialogModule.imports).toBe(0);
        expect(useFetch).not.toHaveBeenCalled();

        fireEvent.click(payButton);

        expect(payButton.querySelector(".animate-spin")).toBeInTheDocument();
        expect(screen.queryByTestId("pay-dialog")).not.toBeInTheDocument();
        expect(dialogModule.imports).toBe(0);

        releaseDialog();

        await waitFor(() => {
            expect(screen.getByTestId("pay-dialog")).toBeInTheDocument();
        });

        expect(payButton.querySelector(".animate-spin")).not.toBeInTheDocument();
        expect(screen.getByTestId("pay-dialog")).toHaveAttribute("data-open", "true");
        expect(screen.getByTestId("pay-dialog")).toHaveTextContent("inv-1");
        expect(dialogModule.imports).toBe(1);
        expect(useFetch).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: "close-pay" }));

        expect(screen.getByTestId("pay-dialog")).toHaveAttribute("data-open", "false");
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «hides the payment icon without invoices.pay»।
    it("Client billing payment cell: hides the payment icon without invoices.pay", () => {
        permissions.canPay = false;

        render(<ClientBillingPaymentCell client={{ ...client, status: 0 }} />);

        expect(screen.queryByRole("button", { name: "client.actions.pay" })).not.toBeInTheDocument();
        expect(screen.getByText("150").parentElement).toHaveClass("text-destructive");
        expect(dialogModule.imports).toBe(0);
        expect(useFetch).not.toHaveBeenCalled();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows a zero due amount when the client has no invoices»।
    it("Client billing payment cell: shows a zero due amount when the client has no invoices", () => {
        render(<ClientBillingPaymentCell client={{ ...client, invoiceDue: [] }} />);

        expect(screen.getByText("0")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "client.actions.pay" })).not.toBeInTheDocument();
        expect(dialogModule.imports).toBe(0);
    });

    // ক্লায়েন্টের কোনো বকেয়া না থাকলে ওয়ালেটের অগ্রিম টাকা "Due"-এর জায়গায় দেখানো হচ্ছে কি না যাচাই করি।
    it("Client billing payment cell: shows the wallet advance instead of due when nothing is due", () => {
        render(<ClientBillingPaymentCell client={{ ...client, invoiceDue: [], wallet: { balance: 500 } }} />);

        expect(screen.getByText("500").parentElement).toHaveTextContent("client.table.advance: 500");
        expect(screen.queryByText(/client\.table\.total_due/)).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "client.actions.pay" })).not.toBeInTheDocument();
    });

    // বকেয়া ইনভয়েস থাকলে ওয়ালেটে টাকা থাকলেও আগের মতো বকেয়াই দেখানো হচ্ছে কি না যাচাই করি।
    it("Client billing payment cell: keeps showing due when the client has a due invoice and a wallet balance", () => {
        render(<ClientBillingPaymentCell client={{ ...client, wallet: { balance: 500 } }} />);

        expect(screen.getByText("150").parentElement).toHaveTextContent("client.table.total_due: 150");
        expect(screen.queryByText("500")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "client.actions.pay" })).toBeInTheDocument();
    });

    // আংশিক পরিশোধের পর সারিতে মূল বিল নয়, শুধু বাকি টাকা দেখানো হচ্ছে কি না যাচাই করি (৫০০ বিলে ২০০ দেওয়া হলে ৩০০)।
    it("Client billing payment cell: shows only the amount left after a part payment", () => {
        render(
            <ClientBillingPaymentCell
                client={{
                    ...client,
                    invoiceDue: [
                        { uuid: "inv-1", total_amount: 500, after_discount_amount: 500, amount_paid: 200 } as InvoiceDueItem,
                    ],
                }}
            />,
        );

        expect(screen.getByText("300").parentElement).toHaveTextContent("client.table.total_due: 300");
        expect(screen.queryByText("500")).not.toBeInTheDocument();
    });

    // ডিসকাউন্ট দেওয়ার পর সারির বকেয়া থেকে ডিসকাউন্ট (ইনভয়েস ও লাইন দুটোই) বাদ যাচ্ছে কি না যাচাই করি।
    it("Client billing payment cell: takes the invoice discount off the due amount", () => {
        render(
            <ClientBillingPaymentCell
                client={{
                    ...client,
                    invoiceDue: [
                        {
                            uuid: "inv-1",
                            total_amount: 500,
                            discount: 50,
                            line_total_discount: 20,
                            after_discount_amount: 430,
                            amount_paid: 0,
                        } as InvoiceDueItem,
                    ],
                }}
            />,
        );

        expect(screen.getByText("430")).toBeInTheDocument();
        expect(screen.queryByText("500")).not.toBeInTheDocument();
    });

    // কয়েকটি ইনভয়েস থাকলে প্রতিটির বাকি টাকা যোগ করে মোট বকেয়া দেখানো হচ্ছে কি না যাচাই করি।
    it("Client billing payment cell: adds up what is left on every unpaid invoice", () => {
        render(
            <ClientBillingPaymentCell
                client={{
                    ...client,
                    invoiceDue: [
                        { uuid: "inv-1", total_amount: 500, after_discount_amount: 450, amount_paid: 100 } as InvoiceDueItem,
                        { uuid: "inv-2", total_amount: 300, after_discount_amount: 300, amount_paid: 0 } as InvoiceDueItem,
                    ],
                }}
            />,
        );

        expect(screen.getByText("650")).toBeInTheDocument();
    });

    // পেমেন্ট বা ডিসকাউন্টের পর তালিকা আবার লোড হলে একই সারির বকেয়া নতুন তথ্য অনুযায়ী বদলায় কি না যাচাই করি।
    it("Client billing payment cell: updates the due amount when the refreshed row brings a discount or payment", () => {
        const before = {
            ...client,
            invoiceDue: [{ uuid: "inv-1", total_amount: 500, after_discount_amount: 500, amount_paid: 0 } as InvoiceDueItem],
        } as ClientRow;
        const { rerender } = render(<ClientBillingPaymentCell client={before} />);
        expect(screen.getByText("500")).toBeInTheDocument();

        rerender(
            <ClientBillingPaymentCell
                client={{
                    ...before,
                    invoiceDue: [
                        { uuid: "inv-1", total_amount: 500, discount: 100, after_discount_amount: 400, amount_paid: 150 } as InvoiceDueItem,
                    ],
                }}
            />,
        );

        expect(screen.getByText("250")).toBeInTheDocument();
        expect(screen.queryByText("500")).not.toBeInTheDocument();
    });
});
