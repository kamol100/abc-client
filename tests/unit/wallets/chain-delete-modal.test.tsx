import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChainDeleteModal } from "@/components/wallets/chain-delete-modal";
import { LinkedPaymentChainSchema } from "@/components/wallets/wallet-type";
import en from "@/public/lang/en.json";

const deleteItem = vi.hoisted(() => vi.fn());

/** Real English text with the values filled in, so the test reads what the user reads. */
const translate = (key: string, values?: Record<string, unknown>): string => {
    const text = key.split(".").reduce<unknown>(
        (node, part) => (node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined),
        en,
    );
    if (typeof text !== "string") return key;
    return text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values?.[name] ?? ""));
};

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: translate }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({ mutateAsync: deleteItem, isPending: false }),
}));

const billPayment = LinkedPaymentChainSchema.parse({
    source: null,
    amount: 500,
    payment: "PAY-9",
    invoice: "INV-9",
    invoice_deleted: false,
    fund: "cash",
    fund_transaction: "FT-0007",
    wallet: false,
});

describe("ChainDeleteModal for a payment", () => {
    // পেমেন্ট মোছার নিশ্চিতকরণে টিক দেওয়া এন্ট্রি হিসেবে fund লেনদেন তার ক্রমিক আইডি সহ দেখায় এবং পেমেন্টের বর্ণনা দেখায় কি না যাচাই করি।
    it("Payment delete confirmation: lists the fund transaction with its sequence ID as a ticked entry", async () => {
        const user = userEvent.setup();
        render(
            <ChainDeleteModal
                api_url="/payments/pay-uuid"
                linked={billPayment}
                description="payment.chain_delete_description"
            />,
        );

        await user.click(screen.getByRole("button"));

        expect(screen.getByText(en.payment.chain_delete_description)).toBeInTheDocument();
        const fundTransaction = screen.getByRole("checkbox", { name: "Fund transaction FT-0007 (cash)" });
        expect(fundTransaction).toHaveAttribute("data-state", "checked");
        expect(screen.getByRole("checkbox", { name: "Payment PAY-9" })).toHaveAttribute("data-state", "checked");
        expect(screen.getByText(/^cash fund balance goes down by ৳500/)).toBeInTheDocument();
        expect(screen.getByText("Invoice INV-9 is not deleted. This amount becomes due on it again.")).toBeInTheDocument();
    });

    // OK না লেখা পর্যন্ত মুছে ফেলার বোতাম বন্ধ থাকে এবং OK লিখলে পেমেন্ট মোছার অনুরোধ যায় কি না যাচাই করি।
    it("Payment delete confirmation: deletes only after OK is typed", async () => {
        const user = userEvent.setup();
        deleteItem.mockReset();
        deleteItem.mockResolvedValue(undefined);
        render(
            <ChainDeleteModal
                api_url="/payments/pay-uuid"
                linked={billPayment}
                description="payment.chain_delete_description"
            />,
        );

        await user.click(screen.getByRole("button"));
        const deleteButtons = screen.getAllByRole("button", { name: /delete/i });
        const confirmDelete = deleteButtons[deleteButtons.length - 1];
        expect(confirmDelete).toBeDisabled();

        await user.type(screen.getByRole("textbox"), "OK");
        expect(confirmDelete).toBeEnabled();
        await user.click(confirmDelete);

        expect(deleteItem).toHaveBeenCalledTimes(1);
    });
});
