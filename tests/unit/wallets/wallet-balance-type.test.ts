import { describe, expect, it } from "vitest";
import {
    MyWalletBalanceSchema,
    WalletRechargeFormSchema,
    WalletTransactionRowSchema,
    defaultRechargeBalanceType,
} from "@/components/wallets/wallet-type";
import WalletTransactionFilterSchema from "@/components/wallets/wallet-transaction-filter-schema";

const baseRow = { id: "t-1", transaction_id: 9, amount: 120, transaction_type: "deduction" };

describe("wallet balance types", () => {
    // পুরনো লেনদেনে ব্যালেন্সের ধরন না থাকলে বা অচেনা মান এলে সেটি অ্যাকাউন্ট ব্যালেন্স হিসেবে ধরা হয় কিনা যাচাই করি।
    it("Wallet transaction row without a balance type, or with an unknown one: reads as account balance", () => {
        expect(WalletTransactionRowSchema.parse(baseRow).balance_type).toBe("account");
        expect(WalletTransactionRowSchema.parse({ ...baseRow, balance_type: "credit" }).balance_type).toBe("account");
        expect(WalletTransactionRowSchema.parse({ ...baseRow, balance_type: "sms" }).balance_type).toBe("sms");
    });

    // রিসেলারের রিচার্জ চার্জের সাথে যে ক্লায়েন্টের জন্য কাটা হয়েছে তার তথ্য পড়া যায় কিনা যাচাই করি।
    it("Wallet transaction row of a client recharge: keeps the client it was charged for", () => {
        const row = WalletTransactionRowSchema.parse({
            ...baseRow,
            client: { uuid: "c-1", name: "Rahim", pppoe_username: "rahim01" },
        });

        expect(row.client).toMatchObject({ uuid: "c-1", name: "Rahim", pppoe_username: "rahim01" });
        expect(WalletTransactionRowSchema.parse({ ...baseRow, client: null }).client).toBeNull();
    });

    // নিজের ওয়ালেটের উত্তরে অ্যাকাউন্ট ও এসএমএস ব্যালেন্স আলাদা পড়া হয়, আর এসএমএস ব্যালেন্স না এলে শূন্য ধরা হয় কিনা যাচাই করি।
    it("My wallet response: reads account and SMS balance separately, SMS balance 0 when missing", () => {
        expect(MyWalletBalanceSchema.parse({ id: "w-1", balance: "500", sms_balance: "42.5" })).toMatchObject({
            balance: 500,
            sms_balance: 42.5,
        });
        expect(MyWalletBalanceSchema.parse({ balance: 0 }).sms_balance).toBe(0);
    });

    // বিকাশ রিচার্জ ফর্মে ব্যালেন্সের ধরন ডিফল্ট অ্যাকাউন্ট, sms গ্রহণ করে এবং অন্য মান বাতিল করে কিনা যাচাই করি।
    it("bKash recharge form: balance type defaults to account, accepts SMS and rejects anything else", () => {
        expect(WalletRechargeFormSchema.parse({ balance: 100 }).balance_type).toBe("account");
        expect(WalletRechargeFormSchema.parse({ balance: 100, balance_type: "sms" }).balance_type).toBe("sms");
        expect(WalletRechargeFormSchema.safeParse({ balance: 100, balance_type: "credit" }).success).toBe(false);
    });

    // নিজের ওয়ালেট রিচার্জে কোম্পানির জন্য ডিফল্ট এসএমএস ব্যালেন্স এবং রিসেলারের জন্য ডিফল্ট অ্যাকাউন্ট ব্যালেন্স কিনা যাচাই করি।
    it("Own wallet recharge - default balance type: SMS balance for a company, account balance for a reseller", () => {
        expect(defaultRechargeBalanceType(false)).toBe("sms");
        expect(defaultRechargeBalanceType(true)).toBe("account");
    });

    // লেনদেন তালিকার ফিল্টারে ব্যালেন্সের ধরনের দুটি বিকল্প (অ্যাকাউন্ট ও এসএমএস) থাকে কিনা যাচাই করি।
    it("Wallet transaction filter: offers account and SMS as balance types", () => {
        const field = WalletTransactionFilterSchema().find((item) => item.name === "balance_type");

        expect(field && "options" in field ? field.options?.map((option) => option.value) : undefined).toEqual([
            "account",
            "sms",
        ]);
    });
});
