import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CompanyWalletForm from "@/components/company-wallets/company-wallet-form";

type CapturedForm = {
    api: string;
    method: string;
    queryKey: string;
    data: Record<string, unknown>;
    formSchema: { name: string }[];
    transformPayload: (values: Record<string, unknown>) => Record<string, unknown>;
};

const state = vi.hoisted(() => ({ form: null as CapturedForm | null }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({ open, title, children }: { open: boolean; title?: string; children?: ReactNode }) =>
        open ? <div role="dialog" aria-label={title}>{children}</div> : null,
}));

vi.mock("@/components/form-wrapper/form-builder", () => ({
    default: (props: CapturedForm) => {
        state.form = props;
        return <div data-testid="form" />;
    },
}));

describe("platform wallet top-up dialog", () => {
    beforeEach(() => {
        state.form = null;
    });

    // কোম্পানির ওয়ালেটে টপ-আপে ব্যালেন্সের ধরন বেছে নেওয়া যায়, ডিফল্ট অ্যাকাউন্ট ব্যালেন্স, এবং দুই ব্যালেন্সই দেখায় কিনা যাচাই করি।
    it("Company wallet top-up: offers the balance type with account balance as default and shows both balances", () => {
        render(
            <CompanyWalletForm
                target={{ name: "Green Fiber", walletId: "wallet-1", balance: 300, smsBalance: 45 }}
                open
                onOpenChange={() => undefined}
            />
        );

        expect(screen.getByRole("dialog")).toHaveAccessibleName("company_wallet.recharge_title");
        expect(screen.getByText(/company_wallet\.current_balance: ৳300/)).toBeInTheDocument();
        expect(screen.getByText(/company_wallet\.current_sms_balance: ৳45/)).toBeInTheDocument();
        expect(state.form?.api).toBe("wallets/wallet-1");
        expect(state.form?.method).toBe("PUT");
        expect(state.form?.formSchema.map((field) => field.name)).toEqual([
            "balance_type",
            "recharge_method",
            "balance",
            "fund_id",
        ]);
        expect(state.form?.data.balance_type).toBe("account");
        expect(state.form?.transformPayload({ balance_type: "sms", balance: 50 })).toEqual({
            balance_type: "sms",
            balance: 50,
        });
    });

    // রিসেলারের ওয়ালেটে প্ল্যাটফর্ম শুধু এসএমএস ব্যালেন্স যোগ করে: ধরন বাছাইয়ের ঘর থাকে না এবং পাঠানো তথ্যে সবসময় sms যায় কিনা যাচাই করি।
    it("Reseller wallet top-up by the platform: has no balance type field and always sends SMS balance", () => {
        render(
            <CompanyWalletForm
                smsOnly
                target={{ name: "Net City", walletId: "wallet-2", smsBalance: 10 }}
                queryKey="company-reseller-sms-access-7"
                open
                onOpenChange={() => undefined}
            />
        );

        expect(screen.getByRole("dialog")).toHaveAccessibleName("company_wallet.sms_recharge_title");
        expect(screen.queryByText(/company_wallet\.current_balance:/)).not.toBeInTheDocument();
        expect(screen.getByText(/company_wallet\.current_sms_balance: ৳10/)).toBeInTheDocument();
        expect(state.form?.formSchema.map((field) => field.name)).toEqual(["recharge_method", "balance", "fund_id"]);
        expect(state.form?.queryKey).toBe("company-reseller-sms-access-7");
        expect(state.form?.transformPayload({ balance_type: "account", balance: 50 })).toEqual({
            balance_type: "sms",
            balance: 50,
        });
    });

    // ওয়ালেট আইডি না থাকলে টপ-আপ করার কিছু নেই, তাই ডায়ালগ দেখায় না কিনা যাচাই করি।
    it("Wallet top-up without a wallet id: renders nothing", () => {
        const { container } = render(
            <CompanyWalletForm target={{ name: "No Wallet" }} open onOpenChange={() => undefined} />
        );

        expect(container).toBeEmptyDOMElement();
    });
});
