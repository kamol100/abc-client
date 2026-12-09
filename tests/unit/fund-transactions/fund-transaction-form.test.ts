import { describe, expect, it } from "vitest";
import { fundTransactionAccess } from "@/components/fund-transactions/fund-transaction-access";
import { FundTransactionFormFieldSchema } from "@/components/fund-transactions/fund-transaction-form-schema";
import { FundTransactionFormSchema } from "@/components/fund-transactions/fund-transaction-type";

const assignedFund = {
  id: 4,
  uuid: "assigned-fund",
  name: "cash",
  balance: 300,
};

describe("fundTransactionAccess", () => {
  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lets an admin choose a fund and keeps a preset without forcing their own account»।
  it("Fund transaction form: lets an admin choose a fund and keeps a preset without forcing their own account", () => {
    expect(
      fundTransactionAccess({
        roles: ["Admin"],
        staff: { fund: assignedFund },
        presetFund: { uuid: "counter", name: "counter", balance: 80 },
      }),
    ).toMatchObject({
      canChooseFund: true,
      lockFund: false,
      blockSubmit: false,
      showUnassignedWarning: false,
      fundUuid: "counter",
      fundName: "counter",
      fundBalance: 80,
      fundOption: null,
    });

    expect(
      fundTransactionAccess({
        roles: ["Admin"],
        staff: { fund: assignedFund },
      }),
    ).toMatchObject({
      canChooseFund: true,
      fundUuid: null,
      fundOption: null,
    });
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lets a super admin choose a fund»।
  it("Fund transaction form: lets a super admin choose a fund", () => {
    expect(
      fundTransactionAccess({
        roles: ["Super Admin"],
        staff: null,
      }),
    ).toMatchObject({
      canChooseFund: true,
      lockFund: false,
      blockSubmit: false,
    });
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «locks a non-admin to the fund on their profile»।
  it("Fund transaction form: locks a non-admin to the fund on their profile", () => {
    const access = fundTransactionAccess({
      roles: ["Staff"],
      staff: { fund: assignedFund },
      presetFund: { uuid: "counter", name: "counter", balance: 80 },
    });

    expect(access).toMatchObject({
      canChooseFund: false,
      lockFund: true,
      blockSubmit: false,
      showUnassignedWarning: false,
      fundUuid: "assigned-fund",
      fundName: "cash",
      fundBalance: 300,
      fundOption: { value: "assigned-fund", label: "cash" },
    });
  });

  // "সব ফান্ড পরিচালনা" পারমিশন থাকলে অ্যাডমিন না হয়েও যেকোনো ফান্ড বেছে নিতে পারে কি না যাচাই করি।
  it("Fund transaction form: lets a non-admin with the manage all funds permission choose any fund", () => {
    expect(
      fundTransactionAccess({
        roles: ["Manager"],
        canManageAllFunds: true,
        staff: { fund: assignedFund },
        presetFund: { uuid: "counter", name: "counter", balance: 80 },
      }),
    ).toMatchObject({
      canChooseFund: true,
      lockFund: false,
      blockSubmit: false,
      fundUuid: "counter",
      fundOption: null,
    });
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «blocks a non-admin who has no fund account»।
  it("Fund transaction form: blocks a non-admin who has no fund account", () => {
    expect(
      fundTransactionAccess({
        roles: ["Manager"],
        staff: { fund: null },
      }),
    ).toMatchObject({
      fundUuid: null,
      fundOption: null,
      lockFund: true,
      blockSubmit: true,
      showUnassignedWarning: true,
    });
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «does not warn while the profile is still loading»।
  it("Fund transaction form: does not warn while the profile is still loading", () => {
    expect(
      fundTransactionAccess({
        roles: undefined,
        staff: { fund: assignedFund },
      }),
    ).toMatchObject({
      blockSubmit: true,
      showUnassignedWarning: false,
      fundUuid: null,
    });
  });
});

describe("FundTransactionFormFieldSchema", () => {
  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «asks for the sender fund first, then transaction by, amount and note»।
  it("Fund transaction form: asks for the sender fund first, then transaction by, amount and note", () => {
    const fields = FundTransactionFormFieldSchema("receiver-fund");
    const sender = fields[0];

    expect(fields.map((field) => field.name)).toEqual(["transfer_by", "transaction_by", "amount", "note"]);
    expect(fields.some((field) => field.name === "transaction_type")).toBe(false);
    expect(sender && "label" in sender ? sender.label?.labelText : "").toBe(
      "fund_transaction.transfer_by.label",
    );
    expect(sender && "api" in sender ? sender.api : "").toContain("filter=receiver-fund");
    expect(sender && "populate" in sender ? sender.populate : []).toEqual([
      { field: "sender_name", from: "name" },
      { field: "sender_balance", from: "balance" },
      { field: "sender_uuid", from: "uuid" },
    ]);
  });
});

describe("Transaction By field", () => {
  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «is optional, loads staff bKash totals, and fills the limit»।
  it("Fund transaction form: is optional, loads staff bKash totals, and fills the limit", () => {
    const field = FundTransactionFormFieldSchema(null).find((item) => item.name === "transaction_by");

    expect(field && "label" in field ? field.label?.mandatory : undefined).toBeFalsy();
    expect(field && "api" in field ? field.api : "").toBe("/dropdown-bkash-staff-balances");
    expect(field && "populate" in field ? field.populate : []).toEqual([
      { field: "transaction_by_amount", from: "amount" },
    ]);
  });
});

describe("FundTransactionFormSchema transaction by limit", () => {
  const base = { transfer_by: 8, note: "" };
  const amountErrors = (values: Record<string, unknown>) => {
    const result = FundTransactionFormSchema.safeParse({ ...base, ...values });
    return result.success ? [] : result.error.issues.filter((issue) => issue.path[0] === "amount").map((issue) => issue.message);
  };

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «allows any amount when no staff is selected»।
  it("Fund transaction form: allows any amount when no staff is selected", () => {
    expect(amountErrors({ amount: 9999, transaction_by: null, transaction_by_amount: 100 })).toEqual([]);
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «allows an amount equal to the staff total»।
  it("Fund transaction form: allows an amount equal to the staff total", () => {
    expect(amountErrors({ amount: "500.10", transaction_by: 5, transaction_by_amount: 500.1 })).toEqual([]);
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «rejects an amount above the staff total»।
  it("Fund transaction form: rejects an amount above the staff total", () => {
    expect(amountErrors({ amount: 500.11, transaction_by: 5, transaction_by_amount: "500.10" })).toEqual([
      "fund_transaction.transaction_by.errors.max",
    ]);
  });
});

describe("FundTransactionFormSchema", () => {
  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «defaults the transaction type to transfer»।
  it("Fund transaction form: defaults the transaction type to transfer", () => {
    const parsed = FundTransactionFormSchema.parse({
      amount: "25",
      transfer_by: 8,
      note: "",
    });

    expect(parsed.transaction_type).toBe("transfer");
    expect(parsed.amount).toBe(25);
    expect(parsed.note).toBeNull();
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «accepts only a transfer»।
  it("Fund transaction form: accepts only a transfer", () => {
    expect(FundTransactionFormSchema.safeParse({ amount: 10, transaction_type: "deposit", transfer_by: 1 }).success).toBe(
      false,
    );
    expect(FundTransactionFormSchema.safeParse({ amount: 10, transaction_type: "withdraw", transfer_by: 1 }).success).toBe(
      false,
    );
    expect(FundTransactionFormSchema.safeParse({ amount: 10, transaction_type: "expense", transfer_by: 1 }).success).toBe(
      false,
    );
  });

  // ফান্ডের লেনদেন যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «requires a sender fund for a transfer»।
  it("Fund transaction form: requires a sender fund for a transfer", () => {
    const result = FundTransactionFormSchema.safeParse({
      amount: 10,
      transaction_type: "transfer",
    });

    expect(result.success).toBe(false);
  });
});
