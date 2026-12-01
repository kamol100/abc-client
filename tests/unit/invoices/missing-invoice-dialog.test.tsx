import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MissingInvoiceDialog, {
    type MissingInvoiceClient,
} from "@/components/invoices/missing-invoice-dialog";

const api = vi.hoisted(() => ({
    mutate: vi.fn(),
    query: {
        data: undefined as unknown,
        isLoading: false,
        isError: false,
    },
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        // Values are appended so a test can read the count or the days in a label.
        t: (key: string, values?: Record<string, unknown>) =>
            values ? `${key} ${JSON.stringify(values)}` : key,
        i18n: { language: "en" },
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: () => api.query,
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({ mutate: api.mutate, isPending: false }),
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        children,
        footer,
        open,
        title,
        onOpenChange,
    }: {
        children: ReactNode;
        open?: boolean;
        title?: string;
        onOpenChange?: (open: boolean) => void;
        footer?: (props: { close: () => void; loading: boolean }) => ReactNode;
    }) =>
        open ? (
            <section aria-label={title}>
                {children}
                {typeof footer === "function"
                    ? footer({ close: () => onOpenChange?.(false), loading: false })
                    : footer}
            </section>
        ) : null,
}));

function client(overrides: Partial<MissingInvoiceClient>): MissingInvoiceClient {
    return {
        uuid: "client-1",
        name: "Rahim",
        client_id: "C-1",
        phone: "01700000001",
        pppoe_username: "rahim",
        invoice_day: 5,
        billing_type: "auto",
        billed_again_later: false,
        package_name: "10 Mbps",
        package_price: 500,
        discount: 0,
        full_month_amount: 500,
        rest_of_month_amount: 167,
        ...overrides,
    };
}

function setList(clients: MissingInvoiceClient[], remainingDays = 10, dueSmsEnabled = true) {
    api.query = {
        data: {
            success: true,
            data: { month: "2026-05", remaining_days: remainingDays, due_sms_enabled: dueSmsEnabled, clients },
        },
        isLoading: false,
        isError: false,
    };
}

function renderDialog() {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MissingInvoiceDialog open onOpenChange={vi.fn()} />
        </QueryClientProvider>,
    );
    return userEvent.setup();
}

const listDialog = () => screen.getByRole("region", { name: "invoice.missing.title" });
const restOfMonth = () =>
    within(listDialog()).getByRole("radio", { name: /invoice\.missing\.mode\.rest_of_month\.label/ });
const createButton = () => within(listDialog()).getByRole("button", { name: /invoice\.missing\.create/ });

describe("Missing invoice dialog", () => {
    beforeEach(() => {
        api.mutate.mockReset();
        setList([
            client({ uuid: "client-1", name: "Rahim" }),
            client({ uuid: "client-2", name: "Karim", full_month_amount: 300, rest_of_month_amount: 100 }),
        ]);
    });

    // তালিকায় ইনভয়েস না থাকা ক্লায়েন্ট দেখায়, আর কাউকে নির্বাচন না করলে তৈরি বোতাম বন্ধ থাকে।
    it("Missing invoice dialog - no client selected: clients are listed and the create button is disabled", () => {
        renderDialog();

        expect(screen.getByText("Rahim")).toBeTruthy();
        expect(screen.getByText("Karim")).toBeTruthy();
        expect(createButton()).toHaveProperty("disabled", true);
    });

    // প্যাকেজের দাম ০ হলে সেই ক্লায়েন্টের সারিতে সতর্কবার্তা দেখায়, অন্য সারিতে দেখায় না।
    it("Missing invoice dialog - package price is 0: a warning is shown on that client only", () => {
        setList([
            client({ uuid: "client-1", name: "Rahim" }),
            client({
                uuid: "client-2",
                name: "Karim",
                package_price: 0,
                full_month_amount: 0,
                rest_of_month_amount: 0,
            }),
        ]);
        renderDialog();

        expect(screen.getAllByText("invoice.missing.no_price")).toHaveLength(1);
        expect(
            within(screen.getByText("Karim").closest("label") as HTMLElement).getByText("invoice.missing.no_price"),
        ).toBeTruthy();
    });

    // "সব নির্বাচন" সব ক্লায়েন্ট নির্বাচন করে, আবার চাপলে সব বাদ দেয়।
    it("Missing invoice dialog - select all: every client is selected, and cleared when unticked", async () => {
        const user = renderDialog();
        const selectAll = screen.getByRole("checkbox", { name: "invoice.missing.select_all" });

        await user.click(selectAll);

        expect(screen.getByRole("checkbox", { name: "Rahim" }).getAttribute("aria-checked")).toBe("true");
        expect(screen.getByRole("checkbox", { name: "Karim" }).getAttribute("aria-checked")).toBe("true");
        expect(createButton().textContent).toContain('"count":2');

        await user.click(selectAll);

        expect(screen.getByRole("checkbox", { name: "Rahim" }).getAttribute("aria-checked")).toBe("false");
        expect(createButton()).toHaveProperty("disabled", true);
    });

    // একজন ক্লায়েন্ট বেছে তৈরি বোতাম চাপলে আলাদা নিশ্চিতকরণ ছাড়াই শুধু সেই ক্লায়েন্ট ও "full_month" পাঠানো হয়।
    it("Missing invoice dialog - one client, create clicked: only that client is sent with the full month mode", async () => {
        const user = renderDialog();

        await user.click(screen.getByRole("checkbox", { name: "Karim" }));
        await user.click(createButton());

        expect(api.mutate).toHaveBeenCalledTimes(1);
        expect(api.mutate).toHaveBeenCalledWith({
            client_ids: ["client-2"],
            mode: "full_month",
            sms_client_ids: [],
        });
    });

    // "বিলের সময়কাল" অংশে দুই ধরনের মোট টাকা দেখায়; "মাসের বাকি দিন" বেছে নিলে তৈরি বোতামে সেই মোট ও সেই ধরন পাঠানো হয়।
    it("Missing invoice dialog - rest of month chosen: both totals are shown and the rest of month mode is sent", async () => {
        const user = renderDialog();

        await user.click(screen.getByRole("checkbox", { name: "invoice.missing.select_all" }));

        const list = within(listDialog());
        expect(list.getByText("800")).toBeTruthy();
        expect(list.getByText("267")).toBeTruthy();

        await user.click(restOfMonth());
        expect(createButton().textContent).toContain('"amount":"267"');
        await user.click(createButton());

        expect(api.mutate).toHaveBeenCalledWith({
            client_ids: ["client-1", "client-2"],
            mode: "rest_of_month",
            sms_client_ids: [],
        });
    });

    // মাসে বিল করার দিন বাকি না থাকলে "মাসের বাকি দিন" বেছে নেওয়া যায় না এবং কারণ দেখায়।
    it("Missing invoice dialog - no billing days left: the rest of month option is disabled", () => {
        setList([client({ rest_of_month_amount: 0 })], 0);
        renderDialog();

        expect(restOfMonth()).toHaveProperty("disabled", true);
        expect(screen.getByText("invoice.missing.mode.rest_of_month.unavailable")).toBeTruthy();
    });

    // সব ক্লায়েন্টের ইনভয়েস থাকলে খালি বার্তা দেখায় এবং তৈরি বোতাম বন্ধ থাকে।
    it("Missing invoice dialog - no client is missing an invoice: the empty message is shown", () => {
        setList([]);
        renderDialog();

        expect(screen.getByText("invoice.missing.empty")).toBeTruthy();
        expect(createButton()).toHaveProperty("disabled", true);
        expect(screen.getByRole("checkbox", { name: "invoice.missing.select_all" })).toHaveProperty("disabled", true);
    });

    // প্রতিটি সারিতে ক্লায়েন্টের বিলিং টাইপ দেখায়।
    it("Missing invoice dialog - clients of each billing type: the billing type is shown on each row", () => {
        setList([
            client({ uuid: "client-1", name: "Rahim", billing_type: "auto" }),
            client({ uuid: "client-2", name: "Karim", billing_type: "manual" }),
            client({ uuid: "client-3", name: "Salim", billing_type: "no_invoice_this_month" }),
        ]);
        renderDialog();

        const row = (name: string) => within(screen.getByText(name).closest("label") as HTMLElement);
        expect(row("Rahim").getByText("common.auto")).toBeTruthy();
        expect(row("Karim").getByText("common.manual")).toBeTruthy();
        expect(row("Salim").getByText("common.no_invoice_this_month")).toBeTruthy();
    });

    // ইনভয়েসের দিন সামনে থাকা অটো ক্লায়েন্টের সারিতে "আবার বিল হবে" সতর্কবার্তা দেখায়।
    it("Missing invoice dialog - invoice day still to come: a billed again warning is shown on that client only", () => {
        setList([
            client({ uuid: "client-1", name: "Rahim" }),
            client({ uuid: "client-2", name: "Karim", invoice_day: 25, billed_again_later: true }),
        ]);
        renderDialog();

        expect(screen.getAllByText(/invoice\.missing\.billed_again_later/)).toHaveLength(1);
        expect(
            within(screen.getByText("Karim").closest("label") as HTMLElement).getByText(
                'invoice.missing.billed_again_later {"day":25}',
            ),
        ).toBeTruthy();
    });

    // একজনের SMS টিক দিলে সে নির্বাচিতও হয়, আর শুধু তার আইডি sms_client_ids-এ যায়।
    it("Missing invoice dialog - SMS ticked for one client: that client is selected and only it is sent for the SMS", async () => {
        const user = renderDialog();

        await user.click(screen.getByRole("checkbox", { name: "Rahim" }));
        await user.click(screen.getByRole("checkbox", { name: "invoice.missing.sms: Karim" }));

        expect(screen.getByRole("checkbox", { name: "Karim" }).getAttribute("aria-checked")).toBe("true");

        expect(screen.getByText('invoice.missing.sms_count {"count":1}')).toBeTruthy();
        await user.click(createButton());

        expect(api.mutate).toHaveBeenCalledWith({
            client_ids: ["client-1", "client-2"],
            mode: "full_month",
            sms_client_ids: ["client-2"],
        });
    });

    // ক্লায়েন্টের নির্বাচন তুলে নিলে তার SMS টিকও উঠে যায়।
    it("Missing invoice dialog - client unticked after its SMS was ticked: the SMS tick is cleared", async () => {
        const user = renderDialog();
        const sms = () => screen.getByRole("checkbox", { name: "invoice.missing.sms: Karim" });

        await user.click(sms());
        expect(sms().getAttribute("aria-checked")).toBe("true");

        await user.click(screen.getByRole("checkbox", { name: "Karim" }));

        expect(sms().getAttribute("aria-checked")).toBe("false");
        expect(createButton()).toHaveProperty("disabled", true);
    });

    // "নির্বাচিত সবাইকে SMS" শুধু নির্বাচিত ক্লায়েন্টদের SMS টিক দেয়; ফোন নেই এমন ক্লায়েন্ট বাদ থাকে।
    it("Missing invoice dialog - SMS to all selected: only selected clients with a phone are sent for the SMS", async () => {
        setList([
            client({ uuid: "client-1", name: "Rahim" }),
            client({ uuid: "client-2", name: "Karim", phone: null }),
            client({ uuid: "client-3", name: "Salim" }),
        ]);
        const user = renderDialog();

        expect(screen.getByRole("checkbox", { name: "invoice.missing.sms: Karim" })).toHaveProperty("disabled", true);

        await user.click(screen.getByRole("checkbox", { name: "Rahim" }));
        await user.click(screen.getByRole("checkbox", { name: "Karim" }));
        await user.click(screen.getByRole("checkbox", { name: "invoice.missing.sms_selected" }));
        await user.click(createButton());

        expect(api.mutate).toHaveBeenCalledWith({
            client_ids: ["client-1", "client-2"],
            mode: "full_month",
            sms_client_ids: ["client-1"],
        });
    });

    // কোম্পানির SMS সেটিং বন্ধ থাকলে SMS টিক দেওয়া যায় না এবং কারণ দেখায়।
    it("Missing invoice dialog - company SMS setting is off: the SMS checkboxes are disabled and a note explains why", () => {
        setList([client({ uuid: "client-1", name: "Rahim" })], 10, false);
        renderDialog();

        expect(screen.getByText("invoice.missing.sms_off")).toBeTruthy();
        expect(screen.getByRole("checkbox", { name: "invoice.missing.sms: Rahim" })).toHaveProperty("disabled", true);
        expect(screen.getByRole("checkbox", { name: "invoice.missing.sms_selected" })).toHaveProperty("disabled", true);
    });

    // খোঁজার ঘরে নাম বা ফোন লিখলে শুধু মিলে যাওয়া ক্লায়েন্ট দেখায়; কেউ না মিললে "মেলেনি" বার্তা দেখায়।
    it("Missing invoice dialog - search typed: only matching clients are listed, and a message shows when none match", async () => {
        setList([
            client({ uuid: "client-1", name: "Rahim", phone: "01700000001" }),
            client({ uuid: "client-2", name: "Karim", phone: "01800000002", pppoe_username: "karim" }),
        ]);
        const user = renderDialog();
        const search = screen.getByRole("searchbox", { name: "invoice.missing.search" });

        await user.type(search, "0180");
        expect(screen.queryByText("Rahim")).toBeNull();
        expect(screen.getByText("Karim")).toBeTruthy();

        await user.clear(search);
        await user.type(search, "nobody");
        expect(screen.getByText("invoice.missing.no_match")).toBeTruthy();
    });

    // "দেখে নিন" ফিল্টারে শুধু দাম ০ বা আবার বিল হবে এমন ক্লায়েন্ট দেখায়, সাথে প্রতিটি ফিল্টারের সংখ্যা।
    it("Missing invoice dialog - needs a look filter: only clients with no price or a later auto bill are listed", async () => {
        setList([
            client({ uuid: "client-1", name: "Rahim" }),
            client({ uuid: "client-2", name: "Karim", package_price: 0, full_month_amount: 0 }),
            client({ uuid: "client-3", name: "Salim", billing_type: "manual", billed_again_later: true }),
        ]);
        const user = renderDialog();
        const attention = screen.getByRole("button", { name: /invoice\.missing\.filter\.attention/ });

        expect(attention.textContent).toContain("2");
        await user.click(attention);

        expect(attention.getAttribute("aria-pressed")).toBe("true");
        expect(screen.queryByText("Rahim")).toBeNull();
        expect(screen.getByText("Karim")).toBeTruthy();
        expect(screen.getByText("Salim")).toBeTruthy();
    });

    // ফিল্টার চালু থাকলে "সব নির্বাচন" শুধু দেখানো ক্লায়েন্টদের নির্বাচন করে; লুকানো ক্লায়েন্ট পাঠানো হয় না।
    it("Missing invoice dialog - select all with the manual filter on: only the listed clients are selected and sent", async () => {
        setList([
            client({ uuid: "client-1", name: "Rahim", billing_type: "auto" }),
            client({ uuid: "client-2", name: "Karim", billing_type: "manual" }),
        ]);
        const user = renderDialog();

        await user.click(screen.getByRole("button", { name: /invoice\.missing\.filter\.manual/ }));
        await user.click(screen.getByRole("checkbox", { name: "invoice.missing.select_all" }));
        expect(createButton().textContent).toContain('"count":1');
        await user.click(createButton());

        expect(api.mutate).toHaveBeenCalledWith({
            client_ids: ["client-2"],
            mode: "full_month",
            sms_client_ids: [],
        });
    });
});
