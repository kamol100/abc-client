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
        hasPermission: (name: string) => ["invoices.show", "invoices.pay"].includes(name),
    }),
}));

vi.mock("@/app/actions", () => ({
    useFetch: (...args: unknown[]) => useFetch(...args),
}));

vi.mock("@/components/invoices/invoice-print-dialog", () => ({
    default: () => null,
}));

vi.mock("@/components/invoices/invoice-view-dialog", () => ({
    default: () => null,
}));

vi.mock("@/components/delete-modal", () => ({
    DeleteModal: () => null,
}));

// The pay dialog shows what it was given: the client it groups linked connections by.
vi.mock("@/components/invoices/bulk-invoice-pay-dialog", () => ({
    default: ({ open, client }: { open: boolean; client?: { id?: string; name: string; is_linked?: boolean } | null }) =>
        open ? (
            <div data-testid="pay-dialog">
                {client ? `client:${client.id}:${client.name}:${client.is_linked ? "linked" : "single"}` : "no-client"}
            </div>
        ) : null,
}));

const dueInvoice = {
    id: 12,
    uuid: "invoice-uuid",
    status: "due",
    trackID: "16398",
} as InvoiceRow;

const dueBill = {
    uuid: "bill-1",
    trackID: "16398",
    total_amount: 500,
    discount: 0,
    line_total_discount: 0,
    after_discount_amount: 500,
    amount_paid: 0,
};

describe("InvoiceRowActions pay", () => {
    // ইনভয়েস তালিকা থেকে Pay চাপলে লিংকড ক্লায়েন্টসহ পে ডায়ালগ খোলে, যাতে ক্লায়েন্ট তালিকার মতো লিংকড কানেকশনের বিলও দেখায়, যাচাই করি।
    it("Invoice row actions pay: passes the bill's client to the pay dialog so linked connections are listed", async () => {
        const user = userEvent.setup();
        useFetch.mockReset();
        useFetch.mockResolvedValue({
            data: { id: "client-uuid", name: "Rahim", sid: "C-1", pppoe_username: "rahim", is_linked: true, invoiceDue: [dueBill] },
        });

        render(<InvoiceRowActions invoice={dueInvoice} />);
        await user.click(screen.getByRole("button", { name: "invoice.actions.pay" }));

        expect(await screen.findByTestId("pay-dialog")).toHaveTextContent("client:client-uuid:Rahim:linked");
        expect(useFetch).toHaveBeenCalledWith({ url: "/invoice-due/12" });
    });

    // নামহীন ক্লায়েন্টও বাদ পড়ে না, আর রিসেলারকে দেওয়া বিলে (ক্লায়েন্ট নেই) ডায়ালগ শুধু সেই বিলগুলো দেখায়, যাচাই করি।
    it("Invoice row actions pay: keeps a client without a name, and opens a reseller's bill without a client", async () => {
        const user = userEvent.setup();
        useFetch.mockReset();
        useFetch.mockResolvedValueOnce({ data: { id: "client-uuid", invoiceDue: [dueBill] } });

        const { unmount } = render(<InvoiceRowActions invoice={dueInvoice} />);
        await user.click(screen.getByRole("button", { name: "invoice.actions.pay" }));
        expect(await screen.findByTestId("pay-dialog")).toHaveTextContent("client:client-uuid::single");
        unmount();

        useFetch.mockResolvedValueOnce({ data: { name: "Reseller One", invoiceDue: [dueBill] } });
        render(<InvoiceRowActions invoice={dueInvoice} />);
        await user.click(screen.getByRole("button", { name: "invoice.actions.pay" }));
        expect(await screen.findByTestId("pay-dialog")).toHaveTextContent("no-client");
    });
});
