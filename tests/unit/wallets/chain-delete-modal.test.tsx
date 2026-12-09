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

const mutationUrl = vi.hoisted(() => ({ current: "" }));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: { url: string }) => {
        mutationUrl.current = options.url;
        return { mutateAsync: deleteItem, isPending: false };
    },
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

const clientRecharge = LinkedPaymentChainSchema.parse({
    source: "reseller_wallet",
    amount: 500,
    payment: "PAY-12",
    invoice: "INV-12",
    invoice_deleted: false,
    wallet: true,
    client_extension_days: 15,
});

describe("ChainDeleteModal for a reseller's client recharge", () => {
    // রিসেলারের ক্লায়েন্ট রিচার্জের পেমেন্ট মোছার সময় "Client will be inactive" চেকবক্স টিক দেওয়া অবস্থায় দেখায় এবং মোছার অনুরোধে ক্লায়েন্ট বন্ধ করার নির্দেশ যায় কি না যাচাই করি।
    it("Client recharge delete confirmation: shows \"Client will be inactive\" ticked and asks the API to deactivate the client", async () => {
        const user = userEvent.setup();
        render(<ChainDeleteModal api_url="/payments/pay-uuid" linked={clientRecharge} />);

        await user.click(screen.getByRole("button"));

        expect(screen.getByRole("checkbox", { name: "Client will be inactive" })).toHaveAttribute("data-state", "checked");
        expect(screen.getByText(/^This recharge gave the client 15 days\./)).toBeInTheDocument();
        expect(mutationUrl.current).toBe("/payments/pay-uuid?deactivate_client=1");
    });

    // চেকবক্সের টিক তুলে দিলে ক্লায়েন্ট চালু থাকার বার্তা দেখায় এবং মোছার অনুরোধে ক্লায়েন্ট চালু রাখার নির্দেশ যায় কি না যাচাই করি।
    it("Client recharge delete confirmation - unticked: says the client keeps running and asks the API to keep it active", async () => {
        const user = userEvent.setup();
        render(<ChainDeleteModal api_url="/payments/pay-uuid" linked={clientRecharge} />);

        await user.click(screen.getByRole("button"));
        await user.click(screen.getByRole("checkbox", { name: "Client will be inactive" }));

        expect(screen.getByRole("checkbox", { name: "Client will be inactive" })).toHaveAttribute("data-state", "unchecked");
        expect(screen.getByText(/the client keeps running with the 15 days of this recharge/)).toBeInTheDocument();
        expect(mutationUrl.current).toBe("/payments/pay-uuid?deactivate_client=0");
    });

    // সাধারণ বিল পেমেন্ট মোছার নিশ্চিতকরণে এই চেকবক্স দেখায় না এবং মোছার ঠিকানায় বাড়তি কিছু যোগ হয় না কি না যাচাই করি।
    it("Ordinary payment delete confirmation: has no \"Client will be inactive\" choice and sends the plain delete", async () => {
        const user = userEvent.setup();
        render(<ChainDeleteModal api_url="/payments/pay-uuid" linked={billPayment} />);

        await user.click(screen.getByRole("button"));

        expect(screen.queryByRole("checkbox", { name: "Client will be inactive" })).not.toBeInTheDocument();
        expect(mutationUrl.current).toBe("/payments/pay-uuid");
    });
});
