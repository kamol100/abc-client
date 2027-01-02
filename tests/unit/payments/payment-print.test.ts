import { describe, expect, test } from "vitest";
import type { TFunction } from "i18next";
import { buildPrintReport } from "@/components/data-table/print/print-report-build";
import { paymentListParams } from "@/components/payments/payment-filter-schema";
import { paymentPrintReport } from "@/components/payments/payment-print";
import type { PaymentRow } from "@/components/payments/payment-type";

const t = ((key: string) => key) as unknown as TFunction;

describe("Payment list print", () => {
  // "সব পেমেন্ট দেখা"র অনুমতি না থাকলে প্রিন্টেও শুধু নিজের সংগ্রহ আসে, তালিকার মতোই — যাচাই করি।
  test("Without view all payments: the print asks only for the staff member's own collections, as the list does", () => {
    const own = paymentPrintReport({ canViewAllPayments: false, ownStaffId: 7 });
    const all = paymentPrintReport({ canViewAllPayments: true, ownStaffId: 7 });
    const filter = { payment_date: "2026-12-01,2026-12-31", staff_id: "99" };

    expect(own.params?.(filter)).toEqual({ payment_date: "2026-12-01,2026-12-31", staff_id: "7" });
    expect(own.params?.(filter)).toEqual(paymentListParams("payment_date=2026-12-01,2026-12-31&staff_id=99", false, 7));
    expect(paymentPrintReport({ canViewAllPayments: false, ownStaffId: null }).params?.({})).toEqual({ staff_id: "0" });
    expect(all.params?.(filter)).toEqual(filter);
  });

  // পেমেন্টকারী (ক্লায়েন্ট বা রিসেলার), ওয়ালেট থেকে পরিশোধে ফান্ড "Wallet" ও স্ট্যাটাস লেখা ঠিক ছাপা হয় কি না যাচাই করি।
  test("Payment rows: payer is the client or the reseller, wallet payments show Wallet as the fund, amounts add up", () => {
    const config = paymentPrintReport({ canViewAllPayments: true });
    const rows = [
      { id: 1, amount: 500, status: "paid", client: { id: 1, name: "Karim" }, fund: { id: 1, name: "Cash" } },
      { id: 2, amount: 300, status: "partial_paid", client: null, bill_to: { type: "reseller", name: "Net Zone" }, source: "reseller_wallet" },
    ] as PaymentRow[];

    const report = buildPrintReport({ rows, columns: config.columns, visibleIds: ["payer", "fund", "status", "amount"], groupBy: null, t });

    expect(report.groups[0].rows).toEqual([
      ["Karim", "Cash", "invoice.filter.status_paid", "500"],
      ["Net Zone (payment.reseller.label)", "payment.wallet_source", "invoice.filter.status_partial", "300"],
    ]);
    expect(report.sums.amount).toBe(800);
  });
});
