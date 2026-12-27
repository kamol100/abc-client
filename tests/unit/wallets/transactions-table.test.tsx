import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TransactionsTable } from "@/components/wallets/transactions-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";

const state = vi.hoisted(() => ({
    toolbar: null as DataTableToolbarConfig | null,
    reports: { deposit: 500, refund: 50, deduction: 120, withdraw: 30 } as Record<string, number> | undefined,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("@/components/ui/sidebar", () => ({ useSidebar: () => ({ isMobile: false }) }));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: () => false }),
}));

vi.mock("@/hooks/use-my-wallet", () => ({
    useMyWallet: () => ({ wallet: { id: "w-1" }, balance: 1200, smsBalance: 75, isLoading: false }),
}));

vi.mock("@/components/wallets/transactions-column", () => ({ getTransactionsColumns: () => [] }));

vi.mock("@/hooks/use-api-query", () => ({
    default: () => ({
        data: { data: { data: [], pagination: { total: 4 }, reports: state.reports } },
        isLoading: false,
        isFetching: false,
        setCurrentPage: vi.fn(),
    }),
}));

vi.mock("@/components/data-table/data-table", () => ({
    DataTable: ({ toolbar }: { toolbar: DataTableToolbarConfig }) => {
        state.toolbar = toolbar;
        return <div>{toolbar.center?.map((item) => <div key={item.key}>{item.node}</div>)}</div>;
    },
}));

describe("TransactionsTable", () => {
    beforeEach(() => {
        state.toolbar = null;
        state.reports = { deposit: 500, refund: 50, deduction: 120, withdraw: 30 };
    });

    // নিজের ওয়ালেট পেজে অ্যাকাউন্ট ব্যালেন্স, এসএমএস ব্যালেন্স, মোট ডিপোজিট, রিফান্ড ও ডিডাকশন চিপ দেখায় কিনা যাচাই করি।
    it("My wallet transactions: shows balance, SMS balance, total deposit, total refund and total deduction chips", () => {
        render(<TransactionsTable myWallet />);

        expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
            "wallet.balance.label",
            "wallet.sms_balance.label",
            "wallet.reports.deposit",
            "wallet.reports.refund",
            "wallet.reports.deduction",
        ]);
        const amounts = screen.getAllByRole("definition");
        expect(amounts[0]).toHaveTextContent("1,200.00");
        expect(amounts[1]).toHaveTextContent("75.00");
        expect(amounts[2]).toHaveTextContent("500.00");
        expect(amounts[3]).toHaveTextContent("50.00");
        expect(amounts[4]).toHaveTextContent("120.00");
    });

    // নিজের ওয়ালেট পেজে নোট, টাইপ, ব্যালেন্সের ধরন ও মেথড ফিল্টার ও সেটিং বোতাম থাকে এবং বিকাশ বোতাম add স্লটে শেষে থাকে কিনা যাচাই করি।
    it("My wallet transactions: has the note, type, balance type and method filter with the settings button and keeps the bKash button in the add slot", () => {
        render(<TransactionsTable myWallet toolbarAdd={<button type="button">bkash</button>} />);

        const filter = state.toolbar?.features?.filter;
        expect(filter?.filter?.map((field) => field.name)).toEqual(["note", "transaction_type", "balance_type", "recharge_method"]);
        expect(state.toolbar?.features?.add).toBeTruthy();
        expect(state.toolbar && "page" in state.toolbar ? state.toolbar.page : undefined).toBe("my_wallets");
    });

    // ইনলাইন ফিল্টার খুললে চিপের সারি আলাদা থাকে না, ফিল্টার সারিই টুলবারের জায়গা নেয় কিনা যাচাই করি।
    it("My wallet transactions: keeps the chips out of the open inline filter row so the filter sits in the toolbar", () => {
        render(<TransactionsTable myWallet />);

        expect(state.toolbar?.center?.[0]?.inFilterRow).toBe(false);
    });

    // ক্লায়েন্ট ওয়ালেটের মোডালে চিপ ও ফিল্টার আগের মতো থাকে না কিনা যাচাই করি।
    it("Wallet transactions modal: shows no chips and no filter for a client wallet", () => {
        render(<TransactionsTable walletId="w-9" />);

        expect(screen.queryAllByRole("term")).toHaveLength(0);
        expect(state.toolbar?.features?.filter).toBeUndefined();
        expect(state.toolbar?.title).toBe("wallet.title_plural (4)");
    });

    // API মোট না পাঠালে চিপগুলো শূন্য দেখায় কিনা যাচাই করি।
    it("My wallet transactions: shows zero totals when the API sends no totals", () => {
        state.reports = undefined;
        render(<TransactionsTable myWallet />);

        const amounts = screen.getAllByRole("definition");
        expect(amounts[2]).toHaveTextContent("0.00");
        expect(amounts[4]).toHaveTextContent("0.00");
    });
});
