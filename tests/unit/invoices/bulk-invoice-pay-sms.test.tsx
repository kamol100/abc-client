import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BulkInvoicePayDialog from "@/components/invoices/bulk-invoice-pay-dialog";
import { InvoiceDueItem } from "@/components/clients/client-type";

const mutate = vi.hoisted(() => vi.fn());
// The company's "SMS after payment received" setting, as the settings context gives it.
const setting = vi.hoisted(() => ({ paymentSms: 1 as number | undefined }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: () => false }),
    useSetting: (key: string) => (key === "sms_after_payment_received" ? setting.paymentSms : undefined),
    useProfile: () => ({
        profile: { id: "user-1", name: "Collector", status: 1, staff: { fund: { id: 4, name: "cash" } } },
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({ mutate, isPending: false }),
}));

vi.mock("@/components/invoices/invoice-print-dialog", () => ({ default: () => null }));
vi.mock("@/components/invoices/invoice-discount-dialog", () => ({ default: () => null }));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        children,
        footer,
        open,
    }: {
        children: ReactNode;
        open?: boolean;
        footer?: (props: { close: () => void; loading: boolean }) => ReactNode;
    }) =>
        open ? (
            <div>
                {children}
                {typeof footer === "function" ? footer({ close: () => undefined, loading: false }) : footer}
            </div>
        ) : null,
}));

vi.mock("@/components/select-dropdown", () => ({ default: () => null }));
vi.mock("@/components/form/DatePicker", () => ({ default: () => null }));
vi.mock("@/components/form/textarea-field", () => ({ default: () => null }));

// The status choice as two plain buttons, the amount as a plain number input.
vi.mock("@/components/form/radio-field", () => ({
    default: ({ name, options }: { name: string; options: { label: string; value: string | number }[] }) => {
        const { setValue } = useFormContext();
        if (name !== "status") return null;
        return (
            <>
                {options.map((option) => (
                    <button key={option.value} type="button" onClick={() => setValue(name, option.value)}>
                        status-{option.value}
                    </button>
                ))}
            </>
        );
    },
}));

vi.mock("@/components/form/input-field", () => ({
    default: ({ name }: { name: string }) => {
        const { register } = useFormContext();
        return <input aria-label={name} type="number" {...register(name)} />;
    },
}));

/** One invoice of 1000 with 400 already paid: 600 is due. */
const invoiceDue = [
    {
        uuid: "inv-1",
        trackID: "INV-1",
        total_amount: 1000,
        after_discount_amount: 1000,
        discount: 0,
        line_total_discount: 0,
        amount_paid: 400,
    },
] as InvoiceDueItem[];

const renderDialog = () =>
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <BulkInvoicePayDialog invoiceDue={invoiceDue} open onOpenChange={() => undefined} />
        </QueryClientProvider>,
    );

const submitButton = () => screen.getByRole("button", { name: "invoice.bulk_pay.submit" });
const smsBox = () => screen.queryByRole("checkbox", { name: "invoice.bulk_pay.payment_sms.label" });
const sent = () => mutate.mock.calls[0]?.[0] as Record<string, unknown>;

describe("BulkInvoicePayDialog payment received SMS option", () => {
    beforeEach(() => {
        mutate.mockReset();
        setting.paymentSms = 1;
    });

    // "payment received SMS" চেকবক্স ডিফল্টভাবে টিক থাকে এবং পেমেন্টের সাথে SMS পাঠানোর নির্দেশ যায় কি না যাচাই করি।
    it("Pay invoices - payment received SMS: ticked by default and sent with the payment", async () => {
        const user = userEvent.setup();
        renderDialog();

        expect(smsBox()).toBeChecked();

        await user.click(submitButton());
        expect(sent()).toMatchObject({ invoice_ids: ["inv-1"], payment_sms: true });
    });

    // সংগ্রহকারী টিক তুলে দিলে পেমেন্টের সাথে SMS না পাঠানোর নির্দেশ যায় কি না যাচাই করি।
    it("Pay invoices - payment received SMS unticked: the payment asks for no SMS", async () => {
        const user = userEvent.setup();
        renderDialog();

        await user.click(smsBox() as HTMLElement);
        expect(smsBox()).not.toBeChecked();

        await user.click(submitButton());
        expect(sent()).toMatchObject({ invoice_ids: ["inv-1"], payment_sms: false });
    });

    // "SMS after payment received" সেটিং বন্ধ থাকলে চেকবক্স দেখায় না, কারণ তখন কোনো SMS যায় না; পেমেন্ট আগের মতোই যায় কি না যাচাই করি।
    it.each([
        ["off", 0],
        ["not set", undefined],
    ])("Pay invoices - SMS after payment received setting %s: hides the SMS option and still pays", async (_label, value) => {
        setting.paymentSms = value;
        const user = userEvent.setup();
        renderDialog();

        expect(smsBox()).toBeNull();

        await user.click(submitButton());
        expect(sent()).toMatchObject({ invoice_ids: ["inv-1"], fund_id: 4 });
    });
});
