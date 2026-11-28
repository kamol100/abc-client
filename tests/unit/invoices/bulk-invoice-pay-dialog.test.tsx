import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BulkInvoicePayDialog from "@/components/invoices/bulk-invoice-pay-dialog";
import { InvoiceDueItem } from "@/components/clients/client-type";

const session = vi.hoisted(() => ({
    roles: ["Staff"] as unknown,
    canChangeFund: false,
    canUseBkash: false,
    canDiscount: false,
    staff: { fund: { id: 4, name: "cash" } } as {
        fund?: { id?: unknown; name?: string } | null;
    } | null,
}));

const discountHarness = vi.hoisted(() => ({
    enabled: false,
}));

const mutate = vi.hoisted(() => vi.fn());
const mutation = vi.hoisted(() => ({
    onSuccess: undefined as ((response: unknown) => void) | undefined,
}));
const printDialog = vi.hoisted(() => ({
    invoices: [] as Array<{ uuid?: string | null }>,
    open: false,
}));
const fundApi = vi.hoisted(() => ({ value: undefined as string | undefined }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({
        hasPermission: (name: string) => {
            if (name === "invoices.change-fund") return session.canChangeFund;
            if (name === "invoices.bkash-fund-access") return session.canUseBkash;
            if (name === "invoices.apply-discount") return session.canDiscount;
            return false;
        },
    }),
    useSetting: (key: string) => (key === "roles" ? session.roles : undefined),
    useProfile: () => ({
        profile: {
            id: "user-1",
            name: "Collector",
            status: 1,
            staff: session.staff,
        },
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: { onSuccess?: (response: unknown) => void }) => {
        mutation.onSuccess = options.onSuccess;
        return {
            mutate,
            isPending: false,
        };
    },
}));

vi.mock("@/components/invoices/invoice-print-dialog", () => ({
    default: (props: { invoices: Array<{ uuid?: string | null }>; open: boolean }) => {
        printDialog.invoices = props.invoices;
        printDialog.open = props.open;
        return null;
    },
}));

vi.mock("@/components/invoices/invoice-discount-dialog", () => ({
    default: ({
        onUpdated,
        onOpenChange,
    }: {
        onUpdated?: (amount: number) => void;
        onOpenChange?: (open: boolean) => void;
    }) =>
        discountHarness.enabled ? (
            <button
                type="button"
                onClick={() => {
                    onOpenChange?.(true);
                    onUpdated?.(10);
                    onOpenChange?.(false);
                }}
            >
                apply-discount
            </button>
        ) : null,
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        children,
        footer,
        open,
        onOpenChange,
    }: {
        children: ReactNode;
        open?: boolean;
        onOpenChange?: (open: boolean) => void;
        footer?: (props: { close: () => void; loading: boolean }) => React.ReactNode;
    }) =>
        open ? (
            <div>
                <button type="button" onClick={() => onOpenChange?.(false)}>
                    force-close
                </button>
                {children}
                {typeof footer === "function"
                    ? footer({ close: () => onOpenChange?.(false), loading: false })
                    : footer}
            </div>
        ) : null,
}));

vi.mock("@/components/select-dropdown", () => ({
    default: ({
        name,
        api,
        isDisabled,
        placeholder,
    }: {
        name: string;
        api?: string;
        isDisabled?: boolean;
        placeholder?: string;
    }) => {
        if (name === "fund_id") fundApi.value = api;
        const { watch, setValue } = useFormContext();
        const value = watch(name);
        const selected = value == null || value === "" ? "" : String(value);

        return (
            <select
                aria-label={name}
                disabled={Boolean(isDisabled)}
                value={selected}
                onChange={(event) => {
                    const next = event.target.value;
                    setValue(name, next === "" ? undefined : Number(next), {
                        shouldValidate: true,
                        shouldDirty: true,
                    });
                }}
            >
                <option value="">{placeholder}</option>
                <option value="4">cash</option>
                <option value="9">bank</option>
            </select>
        );
    },
}));

vi.mock("@/components/form/DatePicker", () => ({ default: () => null }));
vi.mock("@/components/form/radio-field", () => ({ default: () => null }));
vi.mock("@/components/form/textarea-field", () => ({ default: () => null }));
vi.mock("@/components/form/input-field", () => ({ default: () => null }));

const invoiceDue = [
    {
        uuid: "inv-1",
        trackID: "INV-1",
        total_amount: 100,
        after_discount_amount: 100,
        discount: 0,
        line_total_discount: 0,
        amount_paid: 0,
    },
] as InvoiceDueItem[];

const renderDialog = (
    props?: Partial<{
        invoiceDue: InvoiceDueItem[];
        onOpenChange: (open: boolean) => void;
    }>,
) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    return render(
        <QueryClientProvider client={client}>
            <BulkInvoicePayDialog
                invoiceDue={props?.invoiceDue ?? invoiceDue}
                open
                onOpenChange={props?.onOpenChange ?? (() => undefined)}
            />
        </QueryClientProvider>,
    );
};

const fundSelect = () => screen.getByLabelText("fund_id");
const submitButton = () =>
    screen.getByRole("button", { name: "invoice.bulk_pay.submit" });

describe("BulkInvoicePayDialog fund selection", () => {
    beforeEach(() => {
        mutate.mockReset();
        session.roles = ["Staff"];
        session.canChangeFund = false;
        session.canUseBkash = false;
        session.canDiscount = false;
        discountHarness.enabled = false;
        session.staff = { fund: { id: 4, name: "cash" } };
        fundApi.value = undefined;
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «asks the API for the funds this user may pay into»।
    it("Bulk invoice payment dialog: asks the API for the funds this user may pay into", async () => {
        renderDialog();
        await waitFor(() => expect(fundSelect()).toBeInTheDocument());
        expect(fundApi.value).toBe("/dropdown-funds?scope=invoice-payment");
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «preselects and locks the assigned fund for a non-admin»।
    it("Bulk invoice payment dialog: preselects and locks the assigned fund for a non-admin", async () => {
        const user = userEvent.setup();
        renderDialog();

        await waitFor(() => expect(fundSelect()).toHaveValue("4"));
        expect(fundSelect()).toBeDisabled();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();

        await user.click(submitButton());

        await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
        expect(mutate).toHaveBeenCalledWith(
            expect.objectContaining({ fund_id: 4, invoice_ids: ["inv-1"] }),
        );
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «warns and blocks payment when a non-admin has no fund»।
    it("Bulk invoice payment dialog: warns and blocks payment when a non-admin has no fund", () => {
        session.staff = { fund: null };
        renderDialog();

        expect(fundSelect()).toBeDisabled();
        expect(fundSelect()).toHaveValue("");
        expect(screen.getByRole("alert")).toHaveTextContent(
            "invoice.bulk_pay.fund.errors.unassigned",
        );
        expect(submitButton()).toBeDisabled();
        expect(mutate).not.toHaveBeenCalled();
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lets a staff member with invoices.change-fund choose another fund»।
    it("Bulk invoice payment dialog: lets a staff member with invoices.change-fund choose another fund", async () => {
        const user = userEvent.setup();
        session.canChangeFund = true;
        renderDialog();

        await waitFor(() => expect(fundSelect()).toHaveValue("4"));
        expect(fundSelect()).toBeEnabled();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();

        await user.selectOptions(fundSelect(), "9");
        await user.click(submitButton());

        await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
        expect(mutate).toHaveBeenCalledWith(
            expect.objectContaining({ fund_id: 9 }),
        );
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lets a staff member with invoices.change-fund pay when no fund is assigned»।
    it("Bulk invoice payment dialog: lets a staff member with invoices.change-fund pay when no fund is assigned", async () => {
        const user = userEvent.setup();
        session.canChangeFund = true;
        session.staff = { fund: null };
        renderDialog();

        expect(fundSelect()).toBeEnabled();
        expect(fundSelect()).toHaveValue("");
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(submitButton()).toBeEnabled();

        await user.selectOptions(fundSelect(), "9");
        await user.click(submitButton());

        await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
        expect(mutate).toHaveBeenCalledWith(
            expect.objectContaining({ fund_id: 9 }),
        );
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «locks an Admin or Super Admin role without the permission to its own fund»।
    it("Bulk invoice payment dialog: locks an Admin or Super Admin role without the permission to its own fund", async () => {
        for (const role of ["Admin", "Super Admin"]) {
            session.roles = [role];
            const { unmount } = renderDialog();

            await waitFor(() => expect(fundSelect()).toHaveValue("4"));
            expect(fundSelect()).toBeDisabled();
            unmount();
        }
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lets invoices.bkash-fund-access start on the own fund and switch to another allowed fund»।
    it("Bulk invoice payment dialog: lets invoices.bkash-fund-access start on the own fund and switch to another allowed fund", async () => {
        const user = userEvent.setup();
        session.canUseBkash = true;
        renderDialog();

        await waitFor(() => expect(fundSelect()).toHaveValue("4"));
        expect(fundSelect()).toBeEnabled();

        await user.selectOptions(fundSelect(), "9");
        await user.click(submitButton());

        await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
        expect(mutate).toHaveBeenCalledWith(expect.objectContaining({ fund_id: 9 }));
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lets invoices.bkash-fund-access pay without an own fund (the bKash fund is allowed)»।
    it("Bulk invoice payment dialog: lets invoices.bkash-fund-access pay without an own fund (the bKash fund is allowed)", () => {
        session.canUseBkash = true;
        session.staff = { fund: null };
        renderDialog();

        expect(fundSelect()).toBeEnabled();
        expect(fundSelect()).toHaveValue("");
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(submitButton()).toBeEnabled();
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «does not select a fund or show the unassigned warning while user data is missing»।
    it("Bulk invoice payment dialog: does not select a fund or show the unassigned warning while user data is missing", () => {
        session.staff = {};
        renderDialog();

        expect(fundSelect()).toBeDisabled();
        expect(fundSelect()).toHaveValue("");
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(submitButton()).toBeDisabled();
        expect(mutate).not.toHaveBeenCalled();
    });
});

describe("BulkInvoicePayDialog discount", () => {
    beforeEach(() => {
        mutate.mockReset();
        session.roles = ["Staff"];
        session.canChangeFund = false;
        session.canDiscount = true;
        discountHarness.enabled = true;
        session.staff = { fund: { id: 4, name: "cash" } };
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the pay dialog open and recalculates the discount and due»।
    it("Bulk invoice payment dialog: keeps the pay dialog open and recalculates the discount and due", async () => {
        const user = userEvent.setup();
        const onOpenChange = vi.fn();
        renderDialog({
            onOpenChange,
            invoiceDue: [
                {
                    uuid: "inv-1",
                    trackID: "INV-1",
                    total_amount: 100,
                    after_discount_amount: 80,
                    discount: 0,
                    line_total_discount: 20,
                    amount_paid: 0,
                },
            ] as InvoiceDueItem[],
        });

        expect(screen.getByText(/invoice\.bulk_pay\.row\.discount/)).toHaveTextContent("৳20");
        expect(screen.getAllByText("৳80").length).toBeGreaterThan(0);

        await user.click(screen.getByRole("button", { name: "apply-discount" }));

        expect(screen.getByText(/invoice\.bulk_pay\.row\.discount/)).toHaveTextContent("৳30");
        expect(screen.getAllByText("৳70").length).toBeGreaterThan(0);
        expect(screen.queryByText("৳80")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "invoice.bulk_pay.submit" })).toBeInTheDocument();
        expect(onOpenChange).not.toHaveBeenCalled();

        await user.click(screen.getByRole("button", { name: "force-close" }));
        expect(onOpenChange).not.toHaveBeenCalled();

        await new Promise((resolve) => setTimeout(resolve, 350));
        await user.click(screen.getByRole("button", { name: "force-close" }));
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    // ডিসকাউন্ট দিয়ে পেমেন্ট না করে ডায়ালগ বন্ধ করলে ক্লায়েন্ট ও রিসেলার ক্লায়েন্ট তালিকা আবার লোড হয়, যাতে সারির বকেয়া ডিসকাউন্ট বাদ দিয়ে দেখায় কি না যাচাই করি।
    it("Bulk invoice payment dialog: closing after a discount refreshes the client and reseller client lists", async () => {
        const user = userEvent.setup();
        const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries");
        try {
            const onOpenChange = vi.fn();
            renderDialog({ onOpenChange });

            await user.click(screen.getByRole("button", { name: "apply-discount" }));
            expect(invalidate).not.toHaveBeenCalled();

            await new Promise((resolve) => setTimeout(resolve, 350));
            await user.click(screen.getByRole("button", { name: "force-close" }));

            expect(onOpenChange).toHaveBeenCalledWith(false);
            const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
            expect(keys).toEqual(expect.arrayContaining([["clients"], ["reseller-clients"], ["invoices"]]));
        } finally {
            invalidate.mockRestore();
        }
    });

    // ডিসকাউন্ট না দিয়ে শুধু ডায়ালগ বন্ধ করলে অকারণে তালিকা আবার লোড হয় না কি না যাচাই করি।
    it("Bulk invoice payment dialog: closing without a discount or payment leaves the lists as they are", async () => {
        const user = userEvent.setup();
        const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries");
        try {
            renderDialog();

            await user.click(screen.getByRole("button", { name: "force-close" }));

            expect(invalidate).not.toHaveBeenCalled();
        } finally {
            invalidate.mockRestore();
        }
    });
});

const dueInvoice = (uuid: string, trackID: string) =>
    ({
        uuid,
        trackID,
        total_amount: 500,
        after_discount_amount: 500,
        discount: 0,
        line_total_discount: 0,
        amount_paid: 0,
    }) as InvoiceDueItem;

const clientA = [dueInvoice("client-a-invoice", "INV-A")];
const clientB = [dueInvoice("client-b-invoice", "INV-B")];

/** One dialog instance, as a client-list row keeps it while the row shows another client. */
const renderReusedRow = () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (items: InvoiceDueItem[], open: boolean) => (
        <QueryClientProvider client={queryClient}>
            <BulkInvoicePayDialog invoiceDue={items} open={open} onOpenChange={() => undefined} />
        </QueryClientProvider>
    );
    const result = render(view(clientA, true));
    return {
        showClientB: () => {
            result.rerender(view(clientA, false));
            result.rerender(view(clientB, false));
            result.rerender(view(clientB, true));
        },
    };
};

describe("BulkInvoicePayDialog reused for another client", () => {
    beforeEach(() => {
        mutate.mockReset();
        mutation.onSuccess = undefined;
        printDialog.invoices = [];
        printDialog.open = false;
        session.roles = ["Staff"];
        session.canChangeFund = false;
        session.canUseBkash = false;
        session.canDiscount = false;
        discountHarness.enabled = false;
        session.staff = { fund: { id: 4, name: "cash" } };
    });

    // একই ডায়ালগে আগে এক ক্লায়েন্ট খোলা হলে পরের ক্লায়েন্টের জন্য খুললে শুধু নতুন ক্লায়েন্টের ইনভয়েস টিক করা থাকে এবং পেমেন্টে শুধু সেটাই যায় কি না যাচাই করি।
    it("Bulk invoice payment dialog reopened for another client: preselects and pays only that client's invoice", async () => {
        const user = userEvent.setup();
        const row = renderReusedRow();
        row.showClientB();

        await waitFor(() => expect(fundSelect()).toHaveValue("4"));
        const [selectAll, clientBInvoice] = screen.getAllByRole("checkbox");
        expect(selectAll).toHaveAttribute("data-state", "checked");
        expect(clientBInvoice).toHaveAttribute("data-state", "checked");

        await user.click(submitButton());

        await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
        expect(mutate.mock.calls[0][0].invoice_ids).toEqual(["client-b-invoice"]);
    });

    // আগের ক্লায়েন্টের ইনভয়েস টিক তুলে আবার দিলেও পেমেন্টে শুধু ডায়ালগে দেখানো ইনভয়েস যায়, আগের ক্লায়েন্টের কিছু যুক্ত হয় না কি না যাচাই করি।
    it("Bulk invoice payment dialog reopened for another client: unticking and ticking again sends only the listed invoice", async () => {
        const user = userEvent.setup();
        const row = renderReusedRow();
        row.showClientB();

        await waitFor(() => expect(fundSelect()).toHaveValue("4"));
        const clientBInvoice = screen.getAllByRole("checkbox")[1];
        await user.click(clientBInvoice);
        await user.click(clientBInvoice);
        await user.click(submitButton());

        await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
        expect(mutate.mock.calls[0][0].invoice_ids).toEqual(["client-b-invoice"]);
    });

    // সার্ভার অন্য ক্লায়েন্টের পরিশোধিত ইনভয়েস ফেরত দিলেও রসিদে শুধু এই পেমেন্টে পাঠানো ইনভয়েস ছাপা হয় কি না যাচাই করি।
    it("Bulk invoice payment receipt: prints only the invoices this payment was sent for", async () => {
        const user = userEvent.setup();
        const row = renderReusedRow();
        row.showClientB();

        await waitFor(() => expect(fundSelect()).toHaveValue("4"));
        await user.click(submitButton());
        await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));

        act(() => {
            mutation.onSuccess?.([
                { id: "client-a-invoice", trackID: "INV-A", status: "paid" },
                { id: "client-b-invoice", trackID: "INV-B", status: "paid" },
            ]);
        });

        await waitFor(() => expect(printDialog.open).toBe(true));
        expect(printDialog.invoices.map((invoice) => invoice.uuid)).toEqual(["client-b-invoice"]);
    });
});
