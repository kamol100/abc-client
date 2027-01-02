import { describe, expect, test } from "vitest";
import type { TFunction } from "i18next";
import { buildPrintReport } from "@/components/data-table/print/print-report-build";
import { INVOICE_PRINT_REPORT } from "@/components/invoices/invoice-list-print";
import type { InvoiceRow } from "@/components/invoices/invoice-type";

const t = ((key: string) => key) as unknown as TFunction;

describe("Invoice list print", () => {
  // ইনভয়েস আইডি ফিল্টার তালিকার মতো trackID নামেও পাঠানো হয় কি না যাচাই করি।
  test("Invoice ID filter: the print sends it as trackID too, as the list does", () => {
    expect(INVOICE_PRINT_REPORT.params?.({ track_id: "INV-9", status: "due" })).toEqual({
      track_id: "INV-9",
      trackID: "INV-9",
      status: "due",
    });
    expect(INVOICE_PRINT_REPORT.params?.({ status: "due" })).toEqual({ status: "due" });
  });

  // রিসেলারের বিলে রিসেলারের নাম, আর মোট, ছাড়, পরিমাণ, পরিশোধ ও বাকি কলামের যোগফল ঠিক হয় কি না যাচাই করি।
  test("Invoice rows: reseller bills name the reseller; total, discount, amount, paid and due each add up", () => {
    const rows = [
      {
        trackID: "INV-1",
        status: "partial_paid",
        client: { id: 1, name: "Karim" },
        total_amount: 1000,
        total_discount: 100,
        after_discount_amount: 900,
        amount_paid: 400,
        amount_due: 500,
      },
      {
        trackID: "INV-2",
        status: "due",
        bill_to_type: "reseller",
        bill_to: { type: "reseller", name: "Net Zone" },
        total_amount: 2000,
        total_discount: 0,
        after_discount_amount: 2000,
        amount_paid: 0,
        amount_due: 2000,
      },
    ] as InvoiceRow[];

    const report = buildPrintReport({
      rows,
      columns: INVOICE_PRINT_REPORT.columns,
      visibleIds: ["track_id", "client", "status", "amount"],
      groupBy: null,
      t,
    });

    expect(report.groups[0].rows).toEqual([
      ["INV-1", "Karim", "invoice.filter.status_partial", "900"],
      ["INV-2", "Net Zone (payment.reseller.label)", "invoice.filter.status_due", "2,000"],
    ]);
    expect(report.sums).toEqual({ bill_total: 3000, discount: 100, amount: 2900, paid: 400, due: 2500 });
  });
});
