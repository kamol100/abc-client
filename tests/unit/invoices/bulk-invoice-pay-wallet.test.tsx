import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BulkInvoicePayDialog from "@/components/invoices/bulk-invoice-pay-dialog";
import { InvoiceDueItem } from "@/components/clients/client-type";

const mutate = vi.hoisted(() => vi.fn());

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: () => false }),
    useSetting: () => undefined,
    useProfile: () => ({
        profile: { id: "user-1", name: "Collector", status: 1, staff: { fund: { id: 4, name: "cash" } } },
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({ mutate, isPending: false }),
}));

vi.mock("@/components/invoices/invoice-print-dialog", () => ({ default: () => null }));
vi.mock("@/components/invoices/invoice-discount-dialog", () => ({ default: () => null }));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        children,
        footer,
        open,
    }: {
        children: ReactNode;
        open?: boolean;
        footer?: (props: { close: () => void; loading: boolean }) => ReactNode;
    }) =>
        open ? (
            <div>
                {children}
                {typeof footer === "function" ? footer({ close: () => undefined, loading: false }) : footer}
            </div>
        ) : null,
}));

vi.mock("@/components/select-dropdown", () => ({ default: () => null }));
vi.mock("@/components/form/DatePicker", () => ({ default: () => null }));
vi.mock("@/components/form/textarea-field", () => ({ default: () => null }));

// The status choice as two plain buttons, the amount as a plain number input.
vi.mock("@/components/form/radio-field", () => ({
    default: ({ name, options }: { name: string; options: { label: string; value: string | number }[] }) => {
        const { setValue } = useFormContext();
        if (name !== "status") return null;
        return (
            <>
                {options.map((option) => (
                    <button key={option.value} type="button" onClick={() => setValue(name, option.value)}>
                        status-{option.value}
                    </button>
                ))}
            </>
        );
    },
}));

vi.mock("@/components/form/input-field", () => ({
    default: ({ name }: { name: string }) => {
        const { register } = useFormContext();
        return <input aria-label={name} type="number" {...register(name)} />;
    },
}));

/** One invoice of 1000 with 400 already paid: 600 is due. */
const invoiceDue = [
    {
        uuid: "inv-1",
        trackID: "INV-1",
        total_amount: 1000,
        after_discount_amount: 1000,
        discount: 0,
        line_total_discount: 0,
        amount_paid: 400,
    },
] as InvoiceDueItem[];

const renderDialog = (walletBalance?: number) =>
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <BulkInvoicePayDialog
                invoiceDue={invoiceDue}
                walletBalance={walletBalance}
                open
                onOpenChange={() => undefined}
            />
        </QueryClientProvider>,
    );

const submitButton = () => screen.getByRole("button", { name: "invoice.bulk_pay.submit" });
const walletBox = () => screen.queryByRole("checkbox", { name: "invoice.bulk_pay.use_wallet.label" });
const sent = () => mutate.mock.calls[0]?.[0] as Record<string, unknown>;

describe("BulkInvoicePayDialog wallet option", () => {
    beforeEach(() => {
        mutate.mockReset();
    });

    // ওয়ালেটে অগ্রিম না থাকলে ওয়ালেট চেকবক্স দেখায় না এবং পেমেন্ট আগের মতো ওয়ালেট ছাড়াই যায় কি না যাচাই করি।
    it("Pay invoices - no advance in the wallet: hides the wallet option and pays without the wallet", async () => {
        const user = userEvent.setup();
        renderDialog(0);

        expect(walletBox()).toBeNull();

        await user.click(submitButton());
        expect(sent()).toMatchObject({ invoice_ids: ["inv-1"], fund_id: 4, use_wallet: false });
    });

    // ওয়ালেটে অগ্রিম থাকলে চেকবক্স ডিফল্টভাবে টিক থাকে এবং পেমেন্টে ওয়ালেট ব্যবহার পাঠানো হয় কি না যাচাই করি।
    it("Pay invoices - advance in the wallet: the wallet option is ticked and sent with the payment", async () => {
        const user = userEvent.setup();
        renderDialog(200);

        expect(walletBox()).toBeChecked();

        await user.click(submitButton());
        expect(sent()).toMatchObject({ status: "paid", fund_id: 4, use_wallet: true });
    });

    // টিক তুলে দিলে ওয়ালেট ব্যবহার হয় না, পুরো বকেয়া নগদে সংগ্রহ হয় কি না যাচাই করি।
    it("Pay invoices - wallet option unticked: pays without the wallet", async () => {
        const user = userEvent.setup();
        renderDialog(200);

        await user.click(walletBox() as HTMLElement);
        await user.click(submitButton());

        expect(sent()).toMatchObject({ use_wallet: false });
    });

    // ওয়ালেট (200) বাদে বাকি বকেয়ার (400) চেয়ে বেশি আংশিক টাকা লিখলে submit বন্ধ থাকে, সমান হলে চালু হয় কি না যাচাই করি।
    it("Partial payment with the wallet: the cash amount cannot be more than the due left after the wallet", async () => {
        const user = userEvent.setup();
        renderDialog(200);

        await user.click(screen.getByRole("button", { name: "status-partial" }));
        const amount = screen.getByLabelText("partial_amount");
        await user.type(amount, "401");
        expect(submitButton()).toBeDisabled();

        await user.clear(amount);
        await user.type(amount, "400");
        expect(submitButton()).toBeEnabled();
    });

    // নগদ শূন্য রেখে আংশিক পরিশোধ করলে শুধু ওয়ালেট থেকে পরিশোধ পাঠানো হয় কি না যাচাই করি।
    it("Partial payment of no cash with the wallet: sends a wallet-only payment", async () => {
        const user = userEvent.setup();
        renderDialog(200);

        await user.click(screen.getByRole("button", { name: "status-partial" }));
        await user.click(submitButton());

        expect(sent()).toMatchObject({ status: "partial", partial_amount: 0, use_wallet: true });
    });

    // ওয়ালেটের টাকা পুরো বকেয়া (600) মেটালে আংশিক ঘরে কোনো নগদ লেখা যায় না কি না যাচাই করি।
    it("Wallet covers the whole due: any cash amount is above what is left", async () => {
        const user = userEvent.setup();
        renderDialog(900);

        await user.click(screen.getByRole("button", { name: "status-partial" }));
        await user.type(screen.getByLabelText("partial_amount"), "1");

        expect(submitButton()).toBeDisabled();
    });
});
