import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FundStatementView from "@/components/fund-statement/fund-statement-view";

const statementQuery = vi.hoisted(() => ({
  data: undefined as { data: unknown } | undefined,
  isLoading: false,
  isFetching: false,
  isError: false,
  refetch: () => undefined,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const value = options?.fund ?? options?.name;
      return value ? `${key}:${String(value)}` : key;
    },
    i18n: { language: "en" },
  }),
}));

vi.mock("@/hooks/use-api-query", () => ({
  default: () => statementQuery,
}));

const statement = {
  from: "2026-12-09",
  to: "2026-12-09",
  funds: [
    {
      id: "f-rahim", name: "cash rahim", staff: "Rahim", opening: 100, collected: 500, received: 0, in: 500,
      handed_over: 300, withdrawn: 0, expense: 0, salary: 0, out: 300, closing: 300, balance: 300, proven: true,
      sources: { bill: { amount: 500, count: 2 } },
    },
    {
      id: "f-office", name: "office", staff: null, opening: 1000, collected: 0, received: 300, in: 300,
      handed_over: 0, withdrawn: 0, expense: 200, salary: 0, out: 200, closing: 1100, balance: 1100, proven: true,
      sources: { expense: { amount: 200, count: 1 } },
    },
  ],
  transfers: [
    { id: "t1", tns_id: "TNS-1", from: { id: "f-rahim", name: "cash rahim" }, to: { id: "f-office", name: "office" }, amount: 300, by: "Owner", collection_of: null, date: "2026-12-09", at: null },
  ],
};

describe("Fund statement page", () => {
  beforeEach(() => {
    statementQuery.data = { data: statement };
    statementQuery.isLoading = false;
    statementQuery.isError = false;
  });

  // পেজ খুললে প্রথমে ক্যাশ বই দেখায়, সুইচ বোতামে ফান্ড কার্ড আসে আর আবার চাপলে ক্যাশ বইয়ে ফেরে কিনা যাচাই করি।
  it("Fund statement page: opens on the cash book and the switch button moves to fund cards and back", () => {
    render(<FundStatementView />);

    expect(screen.getByText("fund_statement.cash_book.received")).toBeInTheDocument();
    expect(screen.getByText("fund_statement.sources.bill")).toBeInTheDocument();
    expect(screen.queryByText("fund_statement.cards.where_money")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "fund_statement.switch.to_fund_cards" }));
    expect(screen.getByText("fund_statement.cards.where_money")).toBeInTheDocument();
    expect(screen.getByText("fund_statement.cards.to_fund:office")).toBeInTheDocument();
    expect(screen.queryByText("fund_statement.cash_book.received")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "fund_statement.switch.to_cash_book" }));
    expect(screen.getByText("fund_statement.cash_book.received")).toBeInTheDocument();
  });

  // লোড হওয়ার সময় একই মাপের জায়গা রাখা স্কেলিটন দেখায় আর সুইচ বোতাম জায়গায় থাকে কিনা যাচাই করি।
  it("Fund statement page: keeps the switch in place and shows a placeholder while loading", () => {
    statementQuery.data = undefined;
    statementQuery.isLoading = true;
    const { container } = render(<FundStatementView />);

    expect(screen.getByRole("button", { name: "fund_statement.switch.to_fund_cards" })).toBeInTheDocument();
    expect(container.querySelector(".min-h-\\[30rem\\]")).not.toBeNull();
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });

  // বিকাশ থেকে টানা ট্রান্সফারে কার কালেকশন, অন্য ট্রান্সফারে কে করেছেন তা দেখায় কিনা যাচাই করি।
  it("Fund statement page: names whose bKash collection a pull took and who recorded other transfers", () => {
    statementQuery.data = {
      data: {
        ...statement,
        // The bKash fund is shown too, so the pull is a transfer between shown funds.
        funds: [
          ...statement.funds,
          { ...statement.funds[1], id: "f-bkash", name: "bkash", opening: 50, received: 0, in: 0, handed_over: 50, out: 50, closing: 0, balance: 0, sources: {} },
        ],
        transfers: [
          ...statement.transfers,
          { id: "t2", tns_id: "TNS-2", from: { id: "f-bkash", name: "bkash" }, to: { id: "f-office", name: "office" }, amount: 50, by: null, collection_of: "Rahim", date: "2026-12-09", at: null },
        ],
      },
    };
    render(<FundStatementView />);

    expect(screen.getByText(/fund_statement\.transfers\.by:Owner/)).toBeInTheDocument();
    expect(screen.getByText(/fund_statement\.transfers\.collection_of:Rahim/)).toBeInTheDocument();
  });

  // দুই দিক না মিললে সতর্কবার্তা দেখায়, মিললে দেখায় না কিনা যাচাই করি।
  it("Fund statement page: warns when the two sides of the cash book differ and not when they agree", () => {
    const { unmount } = render(<FundStatementView />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    unmount();

    statementQuery.data = {
      data: {
        ...statement,
        funds: [{ ...statement.funds[1], sources: { ...statement.funds[1].sources, other_in: { amount: 100, count: 1 } } }],
        transfers: [],
      },
    };
    render(<FundStatementView />);
    expect(screen.getByRole("alert")).toHaveTextContent("fund_statement.cash_book.unbalanced");
  });
});
