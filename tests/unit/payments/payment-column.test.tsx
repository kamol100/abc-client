import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { PaymentColumns } from "@/components/payments/payment-column";
import { PaymentRow } from "@/components/payments/payment-type";

// ClientViewLink reads the router (modal / drawer open over the current page).
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    usePathname: () => "/list",
}));

// ClientViewLink prefetches the client detail, so the cell needs a query client, as in the app.
function QueryWrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}


const permissions = vi.hoisted(() => ({
    allowed: true,
    newTab: false as boolean | number,
}));

vi.mock("@/components/delete-modal", () => ({
    DeleteModal: ({ api_url }: { api_url: string }) => <div data-testid="plain-delete">{api_url}</div>,
}));

vi.mock("@/components/wallets/chain-delete-modal", () => ({
    ChainDeleteModal: ({
        api_url,
        linked,
        description,
    }: {
        api_url: string;
        linked: { fund_transaction?: string | null };
        description?: string;
    }) => (
        <div data-testid="chain-delete" data-description={description}>
            {api_url} {linked.fund_transaction}
        </div>
    ),
}));

vi.mock("next/link", () => ({
    default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...props}>{children}</a>
    ),
}));

// Only the hooks the test controls are replaced; the rest is the real provider module.
vi.mock("@/context/app-provider", async (original) => ({
    ...(await original<typeof import("@/context/app-provider")>()),
    usePermissions: () => ({
        hasPermission: (name: string) => name === "clients.show" && permissions.allowed,
    }),
    useSettings: () => ({
        settings: { client_view_open_on_new_tab: permissions.newTab },
    }),
}));

const clientColumn = PaymentColumns.find(
    (column) => "accessorKey" in column && column.accessorKey === "client.name",
);

const renderClientCell = (client: PaymentRow["client"], billTo?: PaymentRow["bill_to"]) => {
    const cell = clientColumn?.cell;

    expect(typeof cell).toBe("function");
    if (typeof cell !== "function") return;

    return render(cell({ row: { original: { client, bill_to: billTo } } } as never) as ReactElement, { wrapper: QueryWrapper });
};

describe("payment client column", () => {
    // পেমেন্টের তালিকা যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «links the client name to the details page»।
    it("Payment column: links the client name to the details page", () => {
        permissions.allowed = true;
        permissions.newTab = false;

        const view = renderClientCell({
            id: 12,
            uuid: "client-uuid",
            name: "Kamal",
        });

        const link = view?.getByRole("link", { name: "Kamal" });
        expect(link).toHaveAttribute("href", "/clients/view/client-uuid");
        expect(link).not.toHaveAttribute("target");
    });

    // পেমেন্টের তালিকা যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «opens the details page in a new tab when that setting is on»।
    it("Payment column: opens the details page in a new tab when that setting is on", () => {
        permissions.allowed = true;
        permissions.newTab = 1;

        const view = renderClientCell({
            id: 12,
            uuid: "client-uuid",
            name: "Kamal",
        });

        expect(view?.getByRole("link", { name: "Kamal" })).toHaveAttribute("target", "_blank");
    });

    // পেমেন্টের তালিকা যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the name as text without view permission»।
    it("Payment column: shows the name as text without view permission", () => {
        permissions.allowed = false;

        const view = renderClientCell({
            id: 12,
            uuid: "client-uuid",
            name: "Kamal",
        });

        expect(view?.queryByRole("link", { name: "Kamal" })).not.toBeInTheDocument();
        expect(view?.getByText("Kamal")).toBeInTheDocument();
    });

    // রিসেলারের ওয়ালেট রিচার্জে ক্লায়েন্ট থাকে না; তখন ক্লায়েন্ট কলামে রিসেলারের নাম ও "Reseller" লেখা দেখায় কি না যাচাই করি।
    it("Payment column: shows the reseller name, marked as a reseller, when a reseller paid", () => {
        permissions.allowed = true;

        const view = renderClientCell(null, { type: "reseller", id: "reseller-uuid", name: "North Net" });

        expect(view?.getByText("North Net")).toBeInTheDocument();
        expect(view?.getByText("(payment.reseller.label)")).toBeInTheDocument();
        expect(view?.queryByRole("link")).not.toBeInTheDocument();
    });

    // ক্লায়েন্টের পেমেন্টে আগের মতোই ক্লায়েন্টের নাম দেখায়, রিসেলারের চিহ্ন দেখায় না কি না যাচাই করি।
    it("Payment column: keeps the client name and no reseller mark when a client paid", () => {
        permissions.allowed = true;

        const view = renderClientCell({ id: 12, uuid: "client-uuid", name: "Kamal" }, null);

        expect(view?.getByRole("link", { name: "Kamal" })).toBeInTheDocument();
        expect(view?.queryByText("(payment.reseller.label)")).not.toBeInTheDocument();
    });

    // পেমেন্টের তালিকা যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows a dash when the payment has no client»।
    it("Payment column: shows a dash when the payment has no client", () => {
        permissions.allowed = true;

        const view = renderClientCell(null);

        expect(view?.queryByRole("link")).not.toBeInTheDocument();
        expect(view?.getByText("—")).toBeInTheDocument();
    });
});

const actionsColumn = PaymentColumns.find((column) => column.id === "actions");

const renderActionsCell = (payment: Partial<PaymentRow>) => {
    const cell = actionsColumn?.cell;

    expect(typeof cell).toBe("function");
    if (typeof cell !== "function") return;

    return render(cell({ row: { original: { id: "pay-uuid", amount: 500, ...payment } } } as never) as ReactElement);
};

/** The confirmation is mounted when the row's Delete action is clicked. */
const openDelete = async () => {
    await userEvent.click(screen.getByRole("button", { name: /delete/i }));
};

describe("payment delete action", () => {
    // পেমেন্টের সাথে fund লেনদেন যুক্ত থাকলে মোছার বোতাম যুক্ত এন্ট্রির তালিকাসহ নিশ্চিতকরণ খোলে এবং fund লেনদেনের আইডি পায় কি না যাচাই করি।
    it("Payment delete: uses the linked-entries confirmation with the fund transaction ID when the payment has one", async () => {
        const view = renderActionsCell({
            linked: {
                source: null,
                amount: 500,
                payment: "PAY-9",
                invoice: "INV-9",
                invoice_deleted: false,
                fund: "cash",
                fund_transaction: "FT-0007",
                wallet: false,
            },
        });

        await openDelete();
        const modal = await view?.findByTestId("chain-delete");
        expect(modal).toHaveTextContent("/payments/pay-uuid FT-0007");
        expect(modal).toHaveAttribute("data-description", "payment.chain_delete_description");
        expect(view?.queryByTestId("plain-delete")).not.toBeInTheDocument();
    });

    // API যুক্ত এন্ট্রির তথ্য না পাঠালে আগের সাধারণ মোছার নিশ্চিতকরণই দেখায় কি না যাচাই করি।
    it("Payment delete: keeps the plain confirmation when the API sends no linked entries", async () => {
        const view = renderActionsCell({ linked: null });

        await openDelete();
        expect(await view?.findByTestId("plain-delete")).toHaveTextContent("/payments/pay-uuid");
        expect(view?.queryByTestId("chain-delete")).not.toBeInTheDocument();
    });
});
