import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import InvoiceReceipt from "@/components/invoices/invoice-receipt";
import { DEFAULT_INVOICE_PRINT_SETTINGS } from "@/components/invoices/invoice-print-config";
import type { InvoiceDetail } from "@/components/invoices/invoice-type";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
    useSettings: () => ({ settings: { company: "VP Net", support_phone: "09666777888" } }),
}));

const home = { id: 1, uuid: "home", sid: 102, name: "Rahim Home", phone: "01700000000", pppoe_username: "rahim.home" };
const office = { id: 2, uuid: "office", sid: 103, name: "Rahim Office", phone: "01700000000", pppoe_username: "rahim.office" };

/** A bill paid in full in the collection, less any discount. */
const paid = (trackID: string, amount: number, client: typeof home, discount = 0) =>
    ({
        id: trackID,
        uuid: trackID,
        trackID,
        status: "paid",
        total_amount: amount,
        discount,
        line_total_discount: 0,
        total_discount: discount,
        after_discount_amount: amount - discount,
        amount_paid: amount - discount,
        last_payment_amount: amount - discount,
        amount_due: 0,
        wallet_balance: 0,
        client,
        lines: [{ description: "Internet bill", amount, quantity: 1, total_amount: amount, discount: 0 }],
    }) as unknown as InvoiceDetail;

/**
 * One collection for two linked connections, as on vp: INV38 (366.67 less a 20 discount)
 * + INV40 of the office, INV39 of the home. 1,046.67 was received.
 */
const collection = [paid("INV38", 366.67, office, 20), paid("INV39", 500, home), paid("INV40", 200, office)];

const rowValue = (label: string) => screen.getByText(label).parentElement?.lastElementChild?.textContent;

describe("Invoice receipt for linked connections", () => {
    // লিংকড সংযোগের বিল একসাথে পরিশোধ হলে basic রসিদে ২০ টাকা ছাড় বাদ দিয়ে বিল ও পরিশোধ 1046.67, কথায়ও সেই টাকা, আর দুই সংযোগের নাম দেখায় কি না যাচাই করি।
    it("Basic print of one collection for two connections, with a 20 discount: bill and paid are 1,046.67, words too, and both names show", () => {
        render(<InvoiceReceipt invoices={collection} printSettings={{ ...DEFAULT_INVOICE_PRINT_SETTINGS, mode: "basic" }} />);

        expect(rowValue("invoice.receipt.total_bill")).toBe("1,046.67");
        expect(rowValue("invoice.receipt.paid")).toBe("1,046.67");
        expect(rowValue("invoice.receipt.total_due")).toBe("0.00");
        expect(screen.getByText(/^One Thousand Forty Seven/)).toBeInTheDocument();
        expect(screen.getByText(/Rahim Office, Rahim Home/)).toBeInTheDocument();
        expect(screen.getByText(/INV38, INV39, INV40/)).toBeInTheDocument();
    });

    // advanced রসিদে প্রতিটি বিলের পাশে তার সংযোগের নাম থাকে; এক ক্লায়েন্টের রসিদে নাম যোগ হয় না, যাচাই করি।
    it("Advanced print of one collection for two connections: each bill names its connection; one client's receipt does not", () => {
        const advanced = { ...DEFAULT_INVOICE_PRINT_SETTINGS, mode: "advanced" as const };
        const { unmount } = render(<InvoiceReceipt invoices={collection} printSettings={advanced} />);

        expect(screen.getByText(/^One Thousand Forty Seven/)).toBeInTheDocument();
        expect(screen.getByText(/INV38 \(Rahim Office\):/)).toBeInTheDocument();
        expect(screen.getByText(/INV39 \(Rahim Home\):/)).toBeInTheDocument();
        unmount();

        render(<InvoiceReceipt invoices={[paid("INV39", 500, home)]} printSettings={advanced} />);
        expect(screen.getByText(/^INV39:/)).toBeInTheDocument();
        expect(screen.queryByText(/INV39 \(Rahim Home\)/)).not.toBeInTheDocument();
    });
});
