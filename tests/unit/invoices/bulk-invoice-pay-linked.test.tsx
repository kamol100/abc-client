import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BulkInvoicePayDialog from "@/components/invoices/bulk-invoice-pay-dialog";
import { advanceUse, buildPayGroups } from "@/components/invoices/bulk-pay-groups";
import type { InvoiceDueItem } from "@/components/clients/client-type";
import type { InvoiceDetail } from "@/components/invoices/invoice-type";

const mutate = vi.hoisted(() => vi.fn());
// The client detail a list row loads: empty until the test says it has arrived.
const detail = vi.hoisted(() => ({ current: undefined as unknown }));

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

// The payment's answer is handed to the dialog by the test, as the API would.
const mutation = vi.hoisted(() => ({ onSuccess: undefined as ((response: unknown) => void) | undefined }));
vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: { onSuccess?: (response: unknown) => void }) => {
        mutation.onSuccess = options.onSuccess;
        return { mutate, isPending: false };
    },
}));
vi.mock("@/components/clients/client-detail-query", () => ({ useClientDetail: () => ({ data: detail.current }) }));
// The receipt shows which bills it prints.
vi.mock("@/components/invoices/invoice-print-dialog", () => ({
    default: ({ invoices, open }: { invoices: InvoiceDetail[]; open: boolean }) =>
        open ? <div data-testid="receipt">{invoices.map((invoice) => invoice.uuid).join(",")}</div> : null,
}));
vi.mock("@/components/invoices/invoice-discount-dialog", () => ({ default: () => null }));
vi.mock("@/components/select-dropdown", () => ({ default: () => null }));
vi.mock("@/components/form/DatePicker", () => ({ default: () => null }));
vi.mock("@/components/form/textarea-field", () => ({ default: () => null }));
vi.mock("@/components/form/radio-field", () => ({ default: () => null }));
vi.mock("@/components/form/input-field", () => ({ default: () => null }));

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

const due = (uuid: string, amount: number, paid = 0): InvoiceDueItem =>
    ({
        uuid,
        trackID: uuid.toUpperCase(),
        total_amount: amount,
        after_discount_amount: amount,
        discount: 0,
        line_total_discount: 0,
        amount_paid: paid,
    }) as InvoiceDueItem;

/** Home (opened): two bills of 500, advance 700. Office: one bill of 1200 with 300 paid, advance 50. Shop: nothing due. */
const homeBills = [due("h1", 500), due("h2", 500)];
const linked = [
    { id: "office", name: "Office", pppoe_username: "rahim_office", wallet_balance: 50, invoiceDue: [due("o1", 1200, 300)] },
    { id: "shop", name: "Shop", pppoe_username: "rahim_shop", wallet_balance: 0, invoiceDue: [] },
];

const renderDialog = () =>
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <BulkInvoicePayDialog
                invoiceDue={homeBills}
                walletBalance={700}
                client={{ id: "home", name: "Home", pppoe_username: "rahim_home", is_linked: true, linked_clients: linked }}
                open
                onOpenChange={() => undefined}
            />
        </QueryClientProvider>,
    );

const submit = () => screen.getByRole("button", { name: "invoice.bulk_pay.submit" });
const sent = () => mutate.mock.calls[0]?.[0] as Record<string, unknown>;
const box = (id: string) => document.getElementById(id) as HTMLElement;
const groups = () => buildPayGroups({ own: { name: "Home", identity: "", invoiceDue: homeBills, walletBalance: 700 }, linked, usesWallet: true });

describe("Pay invoices for linked connections", () => {
    beforeEach(() => {
        mutate.mockReset();
        detail.current = undefined;
    });

    // প্রতিটি সংযোগের অগ্রিম শুধু তার নিজের টিক দেওয়া বিলে লাগে, পূর্ণ টাকায়; টিক না থাকা সংযোগের অগ্রিম গোনা হয় না কি না যাচাই করি।
    it("Advance per connection: each connection's advance covers only its own ticked bills, in whole taka", () => {
        const all = [...homeBills, due("o1", 1200, 300)];

        // Home: 700 of its 1000. Office: its 50 of 900.
        expect(advanceUse(groups(), all, ["h1", "h2", "o1"])).toEqual({ available: 750, used: 750 });
        // Home alone with one bill: only 500 of its 700 can be used; Office's advance is not offered.
        expect(advanceUse(groups(), all, ["h1"])).toEqual({ available: 700, used: 500 });
        // Office alone: Home's 700 never pays Office's bill.
        expect(advanceUse(groups(), all, ["o1"])).toEqual({ available: 50, used: 50 });
        expect(advanceUse(groups(), all, [])).toEqual({ available: 0, used: 0 });
        // A due of 0.60 uses no whole taka of the advance.
        expect(advanceUse(groups(), [due("h1", 0.6)], ["h1"]).used).toBe(0);
    });

    // রিসেলারের স্টাফ ক্লায়েন্টের অগ্রিম ব্যবহার করে না: কোনো সংযোগের অগ্রিম গোনা হয় না কি না যাচাই করি।
    it("Advance for a reseller's staff: no connection's advance is offered", () => {
        const noWallet = buildPayGroups({ own: { name: "Home", identity: "", invoiceDue: homeBills, walletBalance: 700 }, linked, usesWallet: false });

        expect(noWallet.map((group) => group.wallet)).toEqual([0, 0, 0]);
    });

    // কয়েকটি সংযোগের বিল একসাথে পরিশোধ করলে সব বিল একটি রসিদেই ছাপা হয়, যাতে রসিদে পুরো টাকার যোগফল থাকে, যাচাই করি।
    it("Receipt after a collection: every paid bill, of every connection, prints on one receipt", async () => {
        const user = userEvent.setup();
        renderDialog();
        await user.click(submit());

        const paidBill = (uuid: string, client: string) => ({
            id: uuid,
            trackID: uuid.toUpperCase(),
            status: "paid",
            total_amount: 500,
            after_discount_amount: 500,
            amount_paid: 500,
            client: { id: 1, uuid: client, name: client, status: 1 },
            lines: [],
        });
        act(() => mutation.onSuccess?.([paidBill("h1", "home"), paidBill("h2", "home"), paidBill("o1", "office")]));

        expect(screen.getAllByTestId("receipt")).toHaveLength(1);
        expect(screen.getByTestId("receipt")).toHaveTextContent("h1,h2,o1");
    });

    // ডায়ালগ খুললে খোলা ক্লায়েন্ট ও লিংকড সংযোগের সব বিল টিক থাকে এবং সবগুলো পেমেন্টে যায় কি না যাচাই করি।
    it("Pay invoices - linked client opened: every bill, the linked connections' too, is ticked and sent", async () => {
        const user = userEvent.setup();
        renderDialog();

        expect(box("bulk-pay-group-own")).toBeChecked();
        expect(box("bulk-pay-group-office")).toBeChecked();
        expect(box("bulk-pay-group-shop")).toBeDisabled();
        expect(screen.getByText(/O1/)).toBeTruthy();

        await user.click(submit());

        expect(sent()).toMatchObject({ invoice_ids: ["h1", "h2", "o1"], use_wallet: true });
    });

    // সংযোগের টিক তুললে তার সব বিল পেমেন্ট থেকে বাদ যায়, আবার টিক দিলে ফিরে আসে কি না যাচাই করি।
    it("Pay invoices - a connection unticked: its bills leave the payment, and ticking it again brings them back", async () => {
        const user = userEvent.setup();
        renderDialog();

        await user.click(box("bulk-pay-group-own"));
        await user.click(submit());
        expect(sent()).toMatchObject({ invoice_ids: ["o1"] });

        mutate.mockReset();
        await user.click(box("bulk-pay-group-own"));
        await user.click(box("bulk-pay-group-office"));
        await user.click(submit());
        expect(sent()).toMatchObject({ invoice_ids: ["h1", "h2"] });
    });

    // তালিকার সারি থেকে খুললে লিংকড সংযোগের বিল পরে আসে; সেগুলোও টিক হয়ে আসে, আর আগে তোলা টিক ফিরে আসে না কি না যাচাই করি।
    it("Pay invoices - opened from a list row: linked bills that load later arrive ticked, and an unticked bill stays unticked", async () => {
        const user = userEvent.setup();
        const view = () => (
            <BulkInvoicePayDialog
                invoiceDue={homeBills}
                walletBalance={700}
                client={{ id: "home", name: "Home", pppoe_username: "rahim_home", is_linked: true }}
                open
                onOpenChange={() => undefined}
            />
        );
        const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        const { rerender } = render(<QueryClientProvider client={queryClient}>{view()}</QueryClientProvider>);

        await user.click(screen.getByText(/H2/));

        detail.current = { data: { linked_clients: linked } };
        rerender(<QueryClientProvider client={queryClient}>{view()}</QueryClientProvider>);

        expect(box("bulk-pay-group-office")).toBeChecked();
        await user.click(submit());
        expect(sent()).toMatchObject({ invoice_ids: ["h1", "o1"] });
    });
});
