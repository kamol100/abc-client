import { describe, expect, it } from "vitest";
import { InvoiceSchema, InvoiceListSchema, invoicePayerName, isClientInvoice } from "@/tests/e2e/invoices/contract";

const client = { id: 11, uuid: "00000000-0000-4000-8000-000000000011", name: "Fixture client" };
const reseller = { type: "reseller", id: 22, uuid: "00000000-0000-4000-8000-000000000022", name: "Fixture reseller" };
const base = {
  id: "00000000-0000-4000-8000-000000000001", trackID: "TEST-001", status: "due",
  create_date: "2026-12-04", due_date: "2026-12-14", total_amount: "500.00",
  after_discount_amount: "450.00", amount_paid: "0.00", discount: "50.00", line_total_discount: "0.00",
  client, invoice_type: { id: 1, name: "Service" },
};

describe("Invoice browser-test contract", () => {
  // একই তালিকায় ক্লায়েন্ট ইনভয়েস ও client=null রিসেলার ইনভয়েস গ্রহণ করে, কোনো সারি বাদ দেয় না কি না দেখি।
  it("Mixed invoice list: accept client and reseller invoices while preserving both identities and amounts", () => {
    const parsed = InvoiceListSchema.parse({
      data: [base, { ...base, id: "00000000-0000-4000-8000-000000000002", trackID: "TEST-002", client: null, bill_to_type: "reseller", bill_to: reseller }],
      pagination: { total: 2, current_page: 1, total_pages: 1 },
    });
    expect(parsed.data.map(invoice => invoice.trackID)).toEqual(["TEST-001", "TEST-002"]);
    expect(parsed.data.map(invoicePayerName)).toEqual(["Fixture client", "Fixture reseller"]);
    expect(parsed.data[1].client).toBeNull();
    expect(parsed.data[1].after_discount_amount).toBe(450);
  });

  // ইতিহাস বা ক্লায়েন্ট পেমেন্টের ফিক্সচার বাছাইয়ে রিসেলার বাদ যায় এবং পুরোনো ক্লায়েন্ট ইনভয়েস থাকে কি না দেখি।
  it("Client-specific scenarios: select a client-billed invoice without treating a reseller as a client", () => {
    const invoices = [
      InvoiceSchema.parse({ ...base, client: null, bill_to_type: "reseller", bill_to: reseller }),
      InvoiceSchema.parse(base),
      InvoiceSchema.parse({ ...base, bill_to_type: "client", bill_to: { ...client, type: "client" } }),
      InvoiceSchema.parse({ ...base, bill_to_type: "reseller", bill_to: reseller }),
    ];
    expect(invoices.map(isClientInvoice)).toEqual([false, true, true, false]);
    expect(invoices.filter(isClientInvoice).map(invoice => invoice.client.uuid)).toEqual([client.uuid, client.uuid]);
  });

  // কোম্পানিকে বিল করার ক্ষেত্রে ক্লায়েন্ট ও বিলপ্রাপকের UUID null হতে পারে কি না দেখি।
  it("Company invoice detail: accept a null client and a billed company without a UUID", () => {
    const invoice = InvoiceSchema.parse({ ...base, client: null, bill_to_type: "company", bill_to: { type: "company", id: 33, uuid: null, name: "Fixture company" } });
    expect(isClientInvoice(invoice)).toBe(false);
    expect(invoicePayerName(invoice)).toBe("Fixture company");
  });

  for (const [label, patch] of [
    ["a missing client field", { client: undefined }],
    ["a malformed client identity", { client: { ...client, uuid: "invalid" } }],
    ["a malformed billed-party identity", { client: null, bill_to_type: "reseller", bill_to: { ...reseller, id: "invalid" } }],
    ["an invalid invoice UUID", { id: "invalid" }],
    ["a nonnumeric monetary amount", { after_discount_amount: "invalid" }],
    ["a nonfinite monetary amount", { amount_paid: Infinity }],
  ] as const) {
    // nullable ক্লায়েন্ট সমর্থন করলেও ভুল পরিচয়, অনুপস্থিত ফিল্ড ও অবৈধ টাকার মান প্রত্যাখ্যান করে কি না দেখি।
    it(`Malformed invoice response: reject ${label}`, () => {
      expect(InvoiceSchema.safeParse({ ...base, ...patch }).success).toBe(false);
    });
  }

  // নামহীন বিলপ্রাপকের জন্য ভুয়া ক্লায়েন্ট বানায় না এবং স্পষ্ট ফিক্সচার ত্রুটি দেয় কি না দেখি।
  it("Payer display prerequisite: report a missing billed-party name instead of inventing a client", () => {
    const invoice = InvoiceSchema.parse({ ...base, client: null, bill_to_type: "reseller", bill_to: null });
    expect(() => invoicePayerName(invoice)).toThrow("named billed party");
  });
});
