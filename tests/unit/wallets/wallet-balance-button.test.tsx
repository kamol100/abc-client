import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WalletBalanceButton } from "@/components/wallets/my-wallet";

const state = vi.hoisted(() => ({
    balance: 0,
    smsBalance: 0,
    isLoading: false,
    allowed: true,
    enabled: undefined as boolean | undefined,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: () => state.allowed }),
}));

vi.mock("@/hooks/use-my-wallet", () => ({
    useMyWallet: (enabled: boolean) => {
        state.enabled = enabled;
        return { balance: state.balance, smsBalance: state.smsBalance, isLoading: state.isLoading };
    },
}));

vi.mock("@/components/my-button", () => ({
    MyButton: ({ url, children, ...rest }: { url?: string; children?: ReactNode; "aria-label"?: string }) => (
        <a href={url} aria-label={rest["aria-label"]}>{children}</a>
    ),
}));

vi.mock("@/components/display-money", () => ({
    default: ({ amount }: { amount: number }) => <span data-testid="amount">{amount}</span>,
}));

const shownAmounts = () =>
    screen
        .getAllByTestId("amount")
        .filter((node) => node.closest('[aria-hidden="true"]') === null)
        .map((node) => node.textContent);

describe("top bar wallet button", () => {
    beforeEach(() => {
        state.balance = 0;
        state.smsBalance = 0;
        state.isLoading = false;
        state.allowed = true;
    });

    // দুই ব্যালেন্সই শূন্যের বেশি হলে অ্যাকাউন্ট ও এসএমএস ব্যালেন্স পালা করে দেখায় (স্ক্রল অ্যানিমেশন), আর লুপ বন্ধ করার বাড়তি সারিটি স্ক্রিন রিডার থেকে লুকানো থাকে কিনা যাচাই করি।
    it("Top bar wallet - both balances above 0: account and SMS balance take turns with the roll animation", () => {
        state.balance = 35290;
        state.smsBalance = 500;
        render(<WalletBalanceButton />);

        const roll = screen.getByTestId("wallet-balance-roll");
        expect(roll).toHaveClass("animate-balance-roll", "motion-reduce:animate-none");
        expect(within(roll).getAllByTestId("amount").map((node) => node.textContent)).toEqual(["35290", "500", "35290"]);
        expect(shownAmounts()).toEqual(["35290", "500"]);
        expect(screen.getByRole("link")).toHaveAccessibleName("wallet.my_balance · wallet.sms_balance.label");
        expect(screen.getByRole("link")).toHaveAttribute("href", "/my-wallets");
    });

    // অ্যাকাউন্ট ব্যালেন্স শূন্য হলে শুধু এসএমএস ব্যালেন্স দেখায় এবং কোনো অ্যানিমেশন থাকে না কিনা যাচাই করি।
    it("Top bar wallet - account balance 0, SMS balance above 0: shows only the SMS balance, without animation", () => {
        state.smsBalance = 500;
        render(<WalletBalanceButton />);

        expect(screen.queryByTestId("wallet-balance-roll")).not.toBeInTheDocument();
        expect(shownAmounts()).toEqual(["500"]);
        expect(screen.getByText("wallet.balance_type.short.sms")).toBeInTheDocument();
        expect(screen.queryByText("wallet.balance.label")).not.toBeInTheDocument();
        expect(screen.getByRole("link")).toHaveAccessibleName("wallet.sms_balance.label");
    });

    // এসএমএস ব্যালেন্স শূন্য হলে শুধু অ্যাকাউন্ট ব্যালেন্স দেখায় এবং কোনো অ্যানিমেশন থাকে না কিনা যাচাই করি।
    it("Top bar wallet - SMS balance 0, account balance above 0: shows only the account balance, without animation", () => {
        state.balance = 35290;
        render(<WalletBalanceButton />);

        expect(screen.queryByTestId("wallet-balance-roll")).not.toBeInTheDocument();
        expect(shownAmounts()).toEqual(["35290"]);
        expect(screen.getByText("wallet.balance.label")).toBeInTheDocument();
        expect(screen.queryByText("wallet.balance_type.short.sms")).not.toBeInTheDocument();
    });

    // দুই ব্যালেন্সই শূন্য হলে বোতামটি থাকে এবং অ্যাকাউন্ট ব্যালেন্স শূন্য হিসেবে স্থিরভাবে দেখায় কিনা যাচাই করি।
    it("Top bar wallet - both balances 0: keeps the button and shows the account balance as 0, without animation", () => {
        render(<WalletBalanceButton />);

        expect(screen.queryByTestId("wallet-balance-roll")).not.toBeInTheDocument();
        expect(shownAmounts()).toEqual(["0"]);
        expect(screen.getByText("wallet.balance.label")).toBeInTheDocument();
        expect(screen.getByRole("link")).toHaveAccessibleName("wallet.my_balance");
    });

    // লোড হওয়ার সময় একই মাপের জায়গায় স্কেলিটন দেখায়, যাতে পরে বারের কিছু না নড়ে কিনা যাচাই করি।
    it("Top bar wallet - while loading: holds the same fixed slot and shows no amount yet", () => {
        state.isLoading = true;
        state.balance = 35290;
        state.smsBalance = 500;
        render(<WalletBalanceButton />);

        expect(screen.getByTestId("wallet-balance-slot")).toHaveClass("h-9", "w-28", "sm:w-48", "overflow-hidden");
        expect(screen.queryAllByTestId("amount")).toHaveLength(0);
    });

    // wallets.my অনুমতি না থাকলে বোতাম দেখায় না এবং ব্যালেন্স আনার অনুরোধও বন্ধ থাকে কিনা যাচাই করি।
    it("Top bar wallet - without the my wallet permission: renders nothing and does not ask for the balance", () => {
        state.allowed = false;
        const { container } = render(<WalletBalanceButton />);

        expect(container).toBeEmptyDOMElement();
        expect(state.enabled).toBe(false);
    });
});
