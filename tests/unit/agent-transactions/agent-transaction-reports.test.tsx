import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AgentTransactionReports from "@/components/agent-transactions/agent-transaction-reports";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

describe("AgentTransactionReports", () => {
  // এজেন্ট লেনদেনের টুলবারে মোট পরিমাণের চিপ দেখায় কি না যাচাই করি।
  it("Agent transaction reports: shows the total amount chip", () => {
    render(<AgentTransactionReports reports={{ total_amount: "1250.5" }} density="full" />);

    expect(screen.getByText("agent_transaction.reports.total")).toBeInTheDocument();
  });

  // রিপোর্ট না এলেও চিপটি জায়গা ধরে রাখে, যাতে টুলবার না সরে।
  it("Agent transaction reports: keeps the chip when reports are missing", () => {
    render(<AgentTransactionReports reports={undefined} isLoading density="full" />);

    expect(screen.getByText("agent_transaction.reports.total")).toBeInTheDocument();
  });
});
