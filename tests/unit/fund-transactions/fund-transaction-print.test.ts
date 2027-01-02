import { describe, expect, test } from "vitest";
import type { TFunction } from "i18next";
import { buildPrintReport } from "@/components/data-table/print/print-report-build";
import { defaultPrintSettings } from "@/components/data-table/print/print-report-settings";
import { fundTransactionPrintReport } from "@/components/fund-transactions/fund-transaction-print";
import type { FundTransactionRow } from "@/components/fund-transactions/fund-transaction-type";

const t = ((key: string, options?: Record<string, string>) =>
  options ? `${key}(${Object.values(options).join("|")})` : key) as unknown as TFunction;

const rows = [
  {
    id: 1,
    tns_id: "TNS-1",
    amount: 500,
    transaction_type: "deposit",
    fund: { id: 1, name: "cash fund" },
    transaction_by: { id: 7, name: "Karim" },
  },
  {
    id: 2,
    tns_id: "TNS-2",
    amount: 200,
    transaction_type: "transfer",
    fund: { id: 1, name: "cash fund" },
    transfer_pair: { id: "u3", tns_id: "TNS-3", direction: "out", fund: { id: 2, name: "bank asia" } },
  },
  { id: 4, tns_id: "TNS-4", amount: 50, transaction_type: "expense", fund: { id: 1, name: "cash fund" } },
] as FundTransactionRow[];

describe("Fund transaction list print", () => {
  // জমা আর খরচ আলাদা কলামে ছাপা হয়, খালি দিক ফাঁকা থাকে আর দুই দিকের মোট আলাদাভাবে যোগ হয় কি না যাচাই করি।
  test("Amounts: deposits print under Received, the rest under Paid; the empty side is blank; each side adds up", () => {
    const config = fundTransactionPrintReport({ url: "fund-transactions", showFund: true });
    const report = buildPrintReport({
      rows,
      columns: config.columns,
      visibleIds: ["tns_id", "fund", "received", "paid"],
      groupBy: null,
      t,
    });

    expect(report.groups[0].rows).toEqual([
      ["TNS-1", "Cash Fund", "500", ""],
      ["TNS-2", "Cash Fund", "", "200"],
      ["TNS-4", "Cash Fund", "", "50"],
    ]);
    expect(report.sums).toEqual({ received: 500, paid: 250 });
  });

  // ট্রান্সফারে অন্য ফান্ডের নাম ও আইডি ছাপা হয় কি না যাচাই করি।
  test("Transfers: the other fund prints with its transaction ID", () => {
    const config = fundTransactionPrintReport({ url: "fund-transactions", showFund: true });
    const report = buildPrintReport({ rows, columns: config.columns, visibleIds: ["other_fund"], groupBy: null, t });

    expect(report.groups[0].rows.map((row) => row[0])).toEqual([
      "—",
      "fund_transaction.transfer_pair.to(Bank Asia|TNS-3)",
      "—",
    ]);
  });

  // একটি ফান্ডের তালিকায় ফান্ড কলাম থাকে না আর সেটিংস আলাদা নামে রাখা হয় কি না যাচাই করি।
  test("One fund's list: no fund column, its own saved settings, the fund's own endpoint", () => {
    const config = fundTransactionPrintReport({ url: "fund-transactions/abc", showFund: false });

    expect(config.columns.map((column) => column.id)).not.toContain("fund");
    expect(config.id).toBe("fund-transactions-fund");
    expect(config.url).toBe("fund-transactions/abc");
  });

  // তালিকার Amount কলাম দেখা গেলে জমা ও খরচ দুটোই টিক দেওয়া থাকে কি না যাচাই করি।
  test("Print starts with Received and Paid ticked when the list shows Amount", () => {
    const config = fundTransactionPrintReport({ url: "fund-transactions", showFund: true });
    const settings = defaultPrintSettings(config.columns, (listColumn) => listColumn !== "note");
    const ticked = settings.columns.filter((column) => column.visible).map((column) => column.id);

    expect(ticked).toEqual(["__sl", "tns_id", "created_at", "fund", "transaction_type", "transaction_by", "received", "paid"]);
  });
});
