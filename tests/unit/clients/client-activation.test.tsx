import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    activationPreview,
    type ActivationInvoicePreview,
} from "@/components/clients/client-activation";
import ClientStatusToggle from "@/components/clients/client-status-toggle";
import { type ClientRow } from "@/components/clients/client-type";

const harness = vi.hoisted(() => ({
    mutate: vi.fn(),
    fetch: vi.fn(async () => ({ success: true, data: {} })),
    isPending: false,
    options: null as {
        ignoreError?: (error: unknown) => boolean;
        onError?: (error: unknown) => void;
        onSuccess?: () => void;
    } | null,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, options?: { month?: string; count?: number }) => {
            if (options?.month) return `${key}:${options.month}`;
            if (typeof options?.count === "number") return `${key}:${options.count}`;
            return key;
        },
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: typeof harness.options) => {
        harness.options = options;
        return { mutate: harness.mutate, isPending: harness.isPending };
    },
}));

vi.mock("@/components/form/DatePicker", () => ({
    default: () => <div data-testid="termination-date" />,
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        children,
        footer,
        title,
    }: {
        children?: ReactNode;
        footer?: (props: { close: () => void; loading: boolean }) => ReactNode;
        title?: string;
    }) => (
        <div role="dialog" aria-label={title}>
            {children}
            {footer?.({ close: () => undefined, loading: harness.isPending })}
        </div>
    ),
}));

vi.mock("@/components/wallets/reseller-recharge", () => ({
    ResellerRechargeDialog: ({
        title,
        submit,
        onRecharged,
    }: {
        title?: string;
        submit?: (payload: { clientUuid: string; cost: number; days: number; note: string }) => Promise<unknown>;
        onRecharged?: () => void;
    }) => (
        <div role="dialog" aria-label={title}>
            <button
                type="button"
                onClick={() => {
                    void submit?.({ clientUuid: "client-1", cost: 10, days: 5, note: "" })?.then(() => onRecharged?.());
                }}
            >
                recharge
            </button>
        </div>
    ),
}));

vi.mock("@/app/actions", () => ({
    useFetch: harness.fetch,
}));

const row = (id: string, status: 0 | 1): ClientRow => ({ id, status }) as ClientRow;

const rechargeNeeded = {
    success: false,
    error: { code: "client_recharge_required", message: "Recharge this client before activating it." },
};

const preview: ActivationInvoicePreview = {
    pppoe_username: "7744",
    client_name: "Activation Client",
    package_name: "Silver",
    package_price: 500,
    create_date: "2026-11-06",
    create_date_label: "6th Nov, 2026",
    month_label: "November, 26",
    remaining_days: 24,
    adjust_amount: 400,
    payment_deadline: 11,
    termination_date: null,
};

const billRequired = {
    success: false,
    error: {
        code: "internet_bill_required",
        message: "Generate the current month internet bill before activating this client.",
        preview,
    },
};

describe("client activation invoice", () => {
    beforeEach(() => {
        harness.mutate.mockReset();
        harness.mutate.mockImplementation((_variables, callbacks?: { onSettled?: () => void }) => {
            callbacks?.onSettled?.();
        });
        harness.isPending = false;
        harness.options = null;
        harness.fetch.mockClear();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «reads the billing preview only for a missing internet bill»।
    it("Client activation: reads the billing preview only for a missing internet bill", () => {
        expect(activationPreview(billRequired)).toEqual(preview);
        expect(activationPreview({ error: { code: "package_price_invalid" } })).toBeNull();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «deactivates an active client without opening the bill»।
    it("Client activation: deactivates an active client without opening the bill", async () => {
        const user = userEvent.setup();
        render(<ClientStatusToggle client={row("client-1", 1)} />);

        await user.click(screen.getByRole("switch"));

        expect(harness.mutate).toHaveBeenCalledWith({ status: 0 }, expect.any(Object));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «opens the bill when activation needs an internet invoice»।
    it("Client activation: opens the bill when activation needs an internet invoice", async () => {
        const user = userEvent.setup();
        render(<ClientStatusToggle client={row("client-1", 0)} />);

        expect(harness.options?.ignoreError?.(billRequired)).toBe(true);
        expect(harness.options?.ignoreError?.({ error: { message: "Mikrotik connection failed!" } })).toBe(false);

        await user.click(screen.getByRole("switch"));
        expect(harness.mutate).toHaveBeenCalledTimes(1);
        expect(harness.mutate).toHaveBeenCalledWith({ status: 1 }, expect.any(Object));

        act(() => {
            harness.options?.onError?.(billRequired);
        });

        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(screen.getByText("7744 | Activation Client | Silver | ৳500.00")).toBeInTheDocument();
        expect(screen.getByText("6th Nov, 2026")).toBeInTheDocument();
        expect(screen.getByLabelText(/client.activation.adjust:November, 26/)).toHaveValue("400");
        expect(screen.getByText("client.activation.remaining_days:24")).toBeInTheDocument();
        expect(screen.getByText("client.activation.amount_calculated")).toBeInTheDocument();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the dialog open until a valid invoice is submitted»।
    it("Client activation: keeps the dialog open until a valid invoice is submitted", async () => {
        const user = userEvent.setup();
        render(<ClientStatusToggle client={row("client-1", 0)} />);
        await user.click(screen.getByRole("switch"));
        act(() => {
            harness.options?.onError?.(billRequired);
        });
        harness.mutate.mockClear();

        await user.click(screen.getByRole("button", { name: "client.activation.submit" }));

        expect(harness.mutate).not.toHaveBeenCalled();
        expect(screen.getByText("client.activation.note.errors.required")).toBeInTheDocument();
        expect(screen.getByRole("dialog")).toBeInTheDocument();

        const amount = screen.getByLabelText(/client.activation.adjust:November, 26/);
        await user.clear(amount);
        await user.type(amount, "250");
        expect(screen.getByText("client.activation.amount_edited")).toBeInTheDocument();

        await user.type(screen.getByLabelText(/client.activation.note_label/), "Rest of November");
        await user.click(screen.getByRole("button", { name: "client.activation.submit" }));

        expect(harness.mutate).toHaveBeenCalledWith({
            status: 1,
            invoice: {
                amount: 250,
                payment_deadline: 11,
                termination_date: null,
                note: "Rest of November",
            },
        }, expect.any(Object));

        act(() => {
            harness.options?.onError?.({ error: { message: "Mikrotik connection failed!" } });
        });
        expect(screen.getByRole("dialog")).toBeInTheDocument();

        act(() => {
            harness.options?.onSuccess?.();
        });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.getByRole("switch")).toBeChecked();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «ignores a second activation click while the first request is still locked»।
    it("Client activation: ignores a second activation click while the first request is still locked", async () => {
        const user = userEvent.setup();
        harness.mutate.mockImplementation(() => undefined);
        render(<ClientStatusToggle client={row("client-1", 0)} />);

        await user.click(screen.getByRole("switch"));
        await user.click(screen.getByRole("switch"));

        expect(harness.mutate).toHaveBeenCalledTimes(1);
    });

    // রিসেলারের মেয়াদোত্তীর্ণ ক্লায়েন্ট সক্রিয় করতে গেলে রিচার্জ ডায়ালগ খোলে, রিচার্জ একই অনুরোধে স্ট্যাটাসসহ যায় এবং সফল হলে সুইচ সক্রিয় দেখায় কি না যাচাই করি।
    it("Client activation: opens the recharge for a reseller's expired client and activates it with the recharge", async () => {
        const user = userEvent.setup();
        render(<ClientStatusToggle client={row("client-1", 0)} />);

        expect(harness.options?.ignoreError?.(rechargeNeeded)).toBe(true);
        await user.click(screen.getByRole("switch"));
        expect(harness.mutate).toHaveBeenCalledWith({ status: 1 }, expect.any(Object));

        act(() => {
            harness.options?.onError?.(rechargeNeeded);
        });
        expect(screen.getByRole("dialog", { name: "client.activation.recharge_title" })).toBeInTheDocument();
        expect(screen.getByRole("switch")).not.toBeChecked();
        expect(screen.getByRole("switch")).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "recharge" }));

        expect(harness.fetch).toHaveBeenCalledWith({
            url: "/client-status/client-1",
            method: "PUT",
            data: { status: 1, recharge: { days: 5 } },
        });
        expect(await screen.findByRole("switch", { checked: true })).toBeInTheDocument();
    });

    // লিস্ট থেকে সারির স্ট্যাটাস বদলে এলে বা একই সেলে অন্য ক্লায়েন্ট এলে সুইচ সারির স্ট্যাটাসই দেখায়, আগের সেভ করা মান ধরে রাখে না কি না যাচাই করি।
    it("Client status switch: follows the row when the list brings a new status or another client", () => {
        const { rerender } = render(<ClientStatusToggle client={row("client-1", 0)} />);
        expect(screen.getByRole("switch")).not.toBeChecked();

        rerender(<ClientStatusToggle client={row("client-1", 1)} />);
        expect(screen.getByRole("switch")).toBeChecked();

        rerender(<ClientStatusToggle client={row("client-2", 0)} />);
        expect(screen.getByRole("switch")).not.toBeChecked();
    });

    // সুইচ দিয়ে সক্রিয় করার পর একই সেলে অন্য নিষ্ক্রিয় ক্লায়েন্ট এলে বা পরে সারিটি আবার নিষ্ক্রিয় হলে সুইচ নিষ্ক্রিয় দেখায় কি না যাচাই করি।
    it("Client status switch: drops its saved status when the cell shows another client or the row changes again", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<ClientStatusToggle client={row("client-1", 0)} />);

        await user.click(screen.getByRole("switch"));
        act(() => {
            harness.options?.onSuccess?.();
        });
        expect(screen.getByRole("switch")).toBeChecked();

        rerender(<ClientStatusToggle client={row("client-2", 0)} />);
        expect(screen.getByRole("switch")).not.toBeChecked();

        rerender(<ClientStatusToggle client={row("client-1", 1)} />);
        expect(screen.getByRole("switch")).toBeChecked();
        rerender(<ClientStatusToggle client={row("client-1", 0)} />);
        expect(screen.getByRole("switch")).not.toBeChecked();
    });
});
