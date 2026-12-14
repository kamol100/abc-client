import { describe, expect, it } from "vitest";
import { buildInvoiceViewModel } from "@/components/invoices/invoice-view-model";
import {
    billDay,
    myBillAsInvoice,
    myBillAsResellerBill,
    myBillExpenseSchema,
    myBillPayWay,
    type MyBillRow,
} from "@/components/my-bills/my-bill-type";
import {
    subscriptionInvoiceDue,
    subscriptionInvoicePaySchema,
    type SubscriptionInvoiceRow,
} from "@/components/subscription-invoices/subscription-invoice-type";

const bill = (overrides: Partial<MyBillRow> = {}): MyBillRow => ({
    id: "bill-1",
    number: "INV73",
    kind: "subscription",
    title: "Basic subscription February",
    issuer: { type: "platform", name: "ISPTIK", phone: "01700000000", address: "Dhaka" },
    issued_on: "2027-02-01 00:00:00",
    due_on: "2027-02-11",
    total: 1000,
    discount: 0,
    amount: 1000,
    paid: 0,
    due: 1000,
    status: "due",
    lines: [{ description: "Basic subscription February", quantity: 1, amount: 1000, total: 1000 }],
    payments: [],
    expense: null,
    expense_amount: 0,
    ...overrides,
});

describe("My bills", () => {
    // বকেয়া বিল কোথায় পরিশোধ হবে — সাবস্ক্রিপশন পেজে, ওয়ালেট থেকে, নাকি কোথাও নয় — তা ঠিক বলে কিনা যাচাই করি।
    it("My bills - Unpaid bill: says where it is paid, and nothing for a paid bill or a platform receipt", () => {
        expect(myBillPayWay(bill())).toBe("subscription");
        expect(myBillPayWay(bill({ kind: "bill", issuer: { type: "company", name: "Genfive" } }))).toBe("wallet");
        expect(myBillPayWay(bill({ status: "paid", paid: 1000, due: 0 }))).toBeNull();
        expect(myBillPayWay(bill({ kind: "wallet_recharge", status: "paid", paid: 1000, due: 0 }))).toBeNull();
        expect(myBillPayWay(bill({ kind: "bill" }))).toBeNull();
    });

    // ওয়ালেট থেকে পরিশোধের ডায়ালগ বিলের নম্বর ও বকেয়া ঠিক পায় কিনা যাচাই করি।
    it("My bills - Pay from wallet: hands the dialog the bill's number and what is due", () => {
        const row = myBillAsResellerBill(bill({ kind: "bill", paid: 400, due: 600, status: "partial" }));

        expect(row).toMatchObject({ id: "bill-1", trackID: "INV73", amount_due: 600, amount_paid: 400 });
    });

    // বিল দেখার সময় যে বিল করেছে সে বিক্রেতা, আর নিজের অ্যাকাউন্ট গ্রাহক হিসেবে দেখায় কিনা যাচাই করি।
    it("My bills - View a bill: shows the issuer as the merchant and the signed-in account as the customer", () => {
        const paid = bill({
            status: "paid",
            paid: 1000,
            due: 0,
            payments: [{ method: "bkash", amount: 1000, paid_on: "2027-02-03 10:00:00", transaction_id: "TRX9" }],
        });
        const model = buildInvoiceViewModel(myBillAsInvoice(paid, "Genfive Technology", "Subscription"), { company: "Genfive Technology" }, null);

        expect(model).toMatchObject({
            invoiceNumber: "INV73",
            merchantName: "ISPTIK",
            merchantPhone: "01700000000",
            merchantAddress: "Dhaka",
            merchantLogoUrl: null,
            customerName: "Genfive Technology",
            invoiceType: "Subscription",
            total: 1000,
            amountPaid: 1000,
            amountDue: 0,
            transactionId: "TRX9",
        });
        expect(model?.lines).toHaveLength(1);
        expect(billDay("2027-02-03 10:00:00")).toBe("2027-02-03");
        expect(billDay(null)).toBe("—");
    });

    // খরচ লেখার ফর্মে ফান্ড ও খরচের ধরন না দিলে আটকায় কিনা যাচাই করি।
    it("My bills - Record as expense: needs a fund and an expense type", () => {
        const empty = myBillExpenseSchema.safeParse({ fund_id: "", expense_type_id: null, voucher: "INV73", note: "" });
        const filled = myBillExpenseSchema.safeParse({ fund_id: 4, expense_type_id: 9, expense_date: new Date(), voucher: "INV73", note: "" });

        expect(empty.success).toBe(false);
        expect(empty.error?.issues.map((issue) => issue.message)).toEqual([
            "my_bill.expense.fund.required",
            "my_bill.expense.type.required",
        ]);
        expect(filled.success).toBe(true);
        // তারিখটি API যে ফরম্যাট চায় (YYYY-MM-DD) সেভাবে যায়।
        expect(myBillExpenseSchema.parse({ fund_id: 4, expense_type_id: 9, expense_date: new Date(2027, 1, 3) }).expense_date).toBe("2027-02-03");
    });
});

describe("Platform subscription invoices", () => {
    const invoice = { amount: 1000, paid: 250 } as SubscriptionInvoiceRow;

    // বকেয়া অঙ্ক ঠিক হিসাব হয় এবং পেমেন্ট লেখার ফর্মে ফান্ড ও তারিখ না দিলে আটকায় কিনা যাচাই করি।
    it("Subscription invoices - Record payment: needs a fund and a date, and shows what is still due", () => {
        expect(subscriptionInvoiceDue(invoice)).toBe(750);
        expect(subscriptionInvoiceDue({ amount: 1000, paid: 1200 } as SubscriptionInvoiceRow)).toBe(0);

        const empty = subscriptionInvoicePaySchema.safeParse({ fund_id: "", received_on: "", reference: "", note: "" });
        expect(empty.error?.issues.map((issue) => issue.message)).toEqual([
            "subscription_invoice.pay.fund.required",
            "subscription_invoice.pay.received_on.required",
        ]);
        const sent = subscriptionInvoicePaySchema.parse({ fund_id: "a-uuid", received_on: new Date(2027, 1, 3), reference: "BR-1", note: "" });
        expect(sent.received_on).toBe("2027-02-03");
    });
});
