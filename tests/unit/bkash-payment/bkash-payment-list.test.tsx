import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import BkashPaymentReportsChips, { bkashStatusChips } from "@/components/bkash-payments/bkash-payment-reports";
import { BkashPaymentColumns } from "@/components/bkash-payments/bkash-payment-column";
import {
  BkashPaymentReportsSchema,
  canDeleteBkashPayment,
  type BkashPaymentRow,
} from "@/components/bkash-payments/bkash-payment-type";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("@/components/delete-modal", () => ({
  DeleteModal: ({ api_url }: { api_url: string }) => <button type="button">delete {api_url}</button>,
}));

vi.mock("@/components/bkash-payments/bkash-payment-retry", () => ({
  useBkashPaymentRetry: () => ({ retry: vi.fn(), isPending: false }),
}));

const reports = BkashPaymentReportsSchema.parse({ recorded: 170, expired: 30, failed: 0 });

const row = (status: BkashPaymentRow["status"]): BkashPaymentRow => ({
  id: "019a0000-0000-7000-8000-000000000001",
  payment_id: "TR1",
  purpose: "client_invoice",
  status,
  money_received: false,
  amount: 100,
});

const actionsCell = (canDelete: boolean, status: BkashPaymentRow["status"]) => {
  const column = BkashPaymentColumns(false, canDelete).find((c) => c.id === "actions");
  const cell = column?.cell as (ctx: { row: { original: BkashPaymentRow } }) => React.ReactNode;
  return render(<>{cell({ row: { original: row(status) } })}</>);
};

describe("bKash payment list", () => {
  // শুধু টাকা থাকা স্ট্যাটাসের চিপ নির্দিষ্ট ক্রমে দেখায় কিনা যাচাই করি।
  it("bKash payment chips: show only statuses with an amount, recorded before expired", () => {
    expect(bkashStatusChips(reports).map((chip) => chip.status)).toEqual(["recorded", "expired"]);

    render(<BkashPaymentReportsChips reports={reports} />);
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
      "bkash_payment.status.recorded",
      "bkash_payment.status.expired",
    ]);
    expect(screen.getAllByRole("definition")[0]).toHaveTextContent("170.00");
  });

  // কোনো স্ট্যাটাসে টাকা না থাকলে চিপ দেখায় না কিনা যাচাই করি।
  it("bKash payment chips: render nothing when every status is zero", () => {
    const { container } = render(<BkashPaymentReportsChips reports={BkashPaymentReportsSchema.parse({})} />);
    expect(container).toBeEmptyDOMElement();
  });

  // মেয়াদ শেষ হওয়া পেমেন্টেই কেবল মোছার বোতাম আসে, তাও অনুমতি থাকলে, কিনা যাচাই করি।
  it("bKash payment row: shows the delete button only for an expired payment and only with the delete permission", async () => {
    expect(canDeleteBkashPayment({ status: "expired" })).toBe(true);
    expect(canDeleteBkashPayment({ status: "recorded" })).toBe(false);

    const expired = actionsCell(true, "expired");
    // The confirmation is mounted when the row's Delete action is clicked.
    await userEvent.click(screen.getByRole("button", { name: "common.delete" }));
    expect(await screen.findByRole("button", { name: /delete \/bkash-payments\// })).toBeInTheDocument();
    expired.unmount();

    const recorded = actionsCell(true, "recorded");
    expect(screen.queryByRole("button", { name: /delete/ })).not.toBeInTheDocument();
    recorded.unmount();

    actionsCell(false, "expired");
    expect(screen.queryByRole("button", { name: /delete/ })).not.toBeInTheDocument();
  });
});
