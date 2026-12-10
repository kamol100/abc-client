import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FundStatementPeriodInput from "@/components/funds/fund-statement-period-input";
import { statementPeriod } from "@/components/funds/fund-statement-period";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

describe("Fund statement period input", () => {
  // অন্য সময়কাল বাছাই করা থাকলে ক্লিয়ার বোতামে আজকের দিনে ফিরে যায় কিনা যাচাই করি।
  it("Fund statement period: clearing another period goes back to today", () => {
    const onChange = vi.fn();
    render(<FundStatementPeriodInput id="period" period={{ from: "2026-11-01", to: "2026-11-30" }} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "common.clear" }));

    expect(onChange).toHaveBeenCalledWith(statementPeriod("today", new Date()));
  });

  // আজকের দিন বাছাই থাকলে ক্লিয়ার বোতাম দেখায় না, কারণ সেটিই ডিফল্ট।
  it("Fund statement period: shows no clear button when the period is already today", () => {
    render(<FundStatementPeriodInput id="period" period={statementPeriod("today", new Date())} onChange={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "common.clear" })).not.toBeInTheDocument();
  });
});
