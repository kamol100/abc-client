import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getCoreRowModel, createTable, type ColumnDef } from "@tanstack/react-table";
import {
  TransferBracket,
  TransferPairLine,
  transferNeighbor,
} from "@/components/fund-transactions/fund-transfer-link";
import type { FundTransactionRow } from "@/components/fund-transactions/fund-transaction-type";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      values ? `${key}|${values.fund}|${values.id}` : key,
    i18n: { language: "en" },
  }),
}));

const tx = (id: string, extra: Partial<FundTransactionRow> = {}): FundTransactionRow =>
  ({ id, amount: 100, transaction_type: "deposit", ...extra }) as unknown as FundTransactionRow;

const pairOf = (id: string, direction: "in" | "out") => ({
  id,
  tns_id: `TNS-${id}`,
  direction,
  fund: { id: 1, name: "Bank" },
});

const tableOf = (data: FundTransactionRow[]) => {
  const columns: ColumnDef<FundTransactionRow>[] = [{ id: "x" }];
  return createTable<FundTransactionRow>({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    state: {},
    onStateChange: () => {},
    renderFallbackValue: null,
  });
};

describe("transferNeighbor", () => {
  // ফান্ড ট্রান্সফারের দুই সারি পাশাপাশি থাকলে কোনটা উপরে আর কোনটা নিচে তা ঠিকমতো বের হয় কি না যাচাই করি।
  it("Fund transfer link: finds the other row right above or right below", () => {
    const table = tableOf([
      tx("a"),
      tx("in", { transfer_pair: pairOf("out", "in") }),
      tx("out", { transaction_type: "transfer", transfer_pair: pairOf("in", "out") }),
    ]);
    const rows = table.getRowModel().rows;

    expect(transferNeighbor(rows[1], table)).toBe("below");
    expect(transferNeighbor(rows[2], table)).toBe("above");
    expect(transferNeighbor(rows[0], table)).toBeNull();
  });

  // অন্য সারি মাঝে থাকলে বা অন্য সারিটি তালিকায় না থাকলে ব্র্যাকেট না দেখানোর সিদ্ধান্ত যাচাই করি।
  it("Fund transfer link: returns nothing when the other row is not next to it", () => {
    const table = tableOf([
      tx("in", { transfer_pair: pairOf("out", "in") }),
      tx("between"),
      tx("out", { transaction_type: "transfer", transfer_pair: pairOf("in", "out") }),
      tx("alone", { transfer_pair: pairOf("missing", "in") }),
    ]);
    const rows = table.getRowModel().rows;

    expect(rows.map((row) => transferNeighbor(row, table))).toEqual([null, null, null, null]);
  });
});

describe("TransferBracket", () => {
  // নিচের সারিতে তীরচিহ্নসহ ব্যাজ আর উপরের সারিতে শুধু রেখা আঁকা হয় কি না যাচাই করি।
  it("Fund transfer link: draws the arrow only on the lower row", () => {
    const { rerender, container } = render(<TransferBracket neighbor="below" direction="in" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelector("[aria-hidden]")).not.toBeNull();

    rerender(<TransferBracket neighbor="above" direction="out" />);
    expect(screen.getByRole("img", { name: "fund_transaction.transfer_pair.linked" })).toBeInTheDocument();
  });

  // পাশে জোড়া সারি না থাকলে কিছুই আঁকা হয় না, তা যাচাই করি।
  it("Fund transfer link: draws nothing without a neighbouring row", () => {
    const { container } = render(<TransferBracket neighbor={null} direction="out" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("TransferPairLine", () => {
  // পাঠানো সারিতে "to" আর গ্রহণের সারিতে "from" লেখা দেখায় কি না যাচাই করি।
  it("Fund transfer link: names the other fund and its ID, to or from", () => {
    const { rerender } = render(<TransferPairLine pair={pairOf("9", "out")} />);
    expect(screen.getByText("fund_transaction.transfer_pair.to|Bank|TNS-9")).toBeInTheDocument();

    rerender(<TransferPairLine pair={pairOf("9", "in")} />);
    expect(screen.getByText("fund_transaction.transfer_pair.from|Bank|TNS-9")).toBeInTheDocument();
  });
});
