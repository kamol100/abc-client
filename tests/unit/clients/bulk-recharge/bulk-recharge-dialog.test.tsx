import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BulkRechargeDialog, { type BulkRechargeClient } from "@/components/clients/bulk-recharge/bulk-recharge-dialog";
import { DEFAULT_DAYS, nextEndDate, parseDays, priceForDays } from "@/components/clients/bulk-recharge/bulk-recharge-cost";

const api = vi.hoisted(() => ({
    mutate: vi.fn(),
    queryOptions: undefined as Record<string, unknown> | undefined,
    query: { data: undefined as unknown, isLoading: false, isFetching: false, isError: false, setCurrentPage: vi.fn() },
    balance: 1000,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: Record<string, unknown>) => {
        api.queryOptions = options;
        return api.query;
    },
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({ mutate: api.mutate, isPending: false }),
}));

vi.mock("@/hooks/use-my-wallet", () => ({
    useMyWallet: () => ({ balance: api.balance, isSuccess: true }),
}));

// The real select opens a portal that jsdom cannot drive; a plain <select> keeps the same value flow.
const SelectTriggerMock = vi.hoisted(() => (_props: { "aria-label"?: string }) => null);
vi.mock("@/components/ui/select", () => ({
    Select: ({
        value,
        onValueChange,
        children,
    }: {
        value: string;
        onValueChange: (value: string) => void;
        children: ReactNode;
    }) => {
        // The label sits on the trigger, as in the real select.
        const trigger = Children.toArray(children).find(
            (child): child is ReactElement<{ "aria-label"?: string }> => isValidElement(child) && child.type === SelectTriggerMock,
        );
        return (
            <select aria-label={trigger?.props["aria-label"]} value={value} onChange={(event) => onValueChange(event.target.value)}>
                {children}
            </select>
        );
    },
    SelectTrigger: SelectTriggerMock,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
    SelectItem: ({ value, children }: { value: string; children: ReactNode }) => <option value={value}>{children}</option>,
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({
        children,
        footer,
        open,
        title,
        headerCenter,
        headerAction,
    }: {
        children: ReactNode;
        open?: boolean;
        title?: string;
        headerCenter?: ReactNode;
        headerAction?: ReactNode;
        footer?: (props: { close: () => void; loading: boolean }) => ReactNode;
    }) =>
        open ? (
            <section aria-label={title}>
                <header>
                    <div data-testid="header-center">{headerCenter}</div>
                    <div data-testid="header-action">{headerAction}</div>
                </header>
                {children}
                {typeof footer === "function" ? footer({ close: vi.fn(), loading: false }) : footer}
            </section>
        ) : null,
}));

function client(overrides: Partial<BulkRechargeClient>): BulkRechargeClient {
    return {
        uuid: "c-1",
        sid: "R-1",
        name: "Karim",
        phone: "01700000001",
        pppoe_username: "karim",
        status: 1,
        termination_date: "2026-12-02",
        package_name: "10 Mbps",
        buying_price: 600,
        price: 900,
        ...overrides,
    };
}

function setList(clients: BulkRechargeClient[], createsInvoice = false) {
    api.query = {
        ...api.query,
        data: {
            success: true,
            data: {
                filter: "expiring",
                today: "2026-11-30",
                creates_invoice: createsInvoice,
                max_clients: 50,
                counts: { expiring: clients.length, expired: 1 },
                clients,
                pagination: { current_page: 1, last_page: 1, per_page: 50, total: clients.length },
            },
        },
    };
}

function renderDialog() {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <BulkRechargeDialog open onOpenChange={vi.fn()} />
        </QueryClientProvider>,
    );
    return userEvent.setup();
}

const submit = () => screen.getByRole("button", { name: /client\.bulk_recharge\.submit/ });

describe("Bulk recharge dialog", () => {
    beforeEach(() => {
        api.mutate.mockReset();
        api.balance = 1000;
        setList([client({ uuid: "c-1", name: "Karim" }), client({ uuid: "c-2", name: "Sohel", buying_price: 300 })]);
    });

    // খোলার সময় "৭ দিনে মেয়াদ শেষ" তালিকা চাওয়া হয় এবং কাউকে না বাছলে রিচার্জ বোতাম বন্ধ থাকে।
    it("Bulk recharge: open on clients expiring in 7 days with the recharge button disabled", () => {
        renderDialog();

        expect(api.queryOptions).toMatchObject({ url: "reseller-bulk-recharge/clients", params: { filter: "expiring" } });
        expect(screen.getByText("Karim")).toBeInTheDocument();
        expect(submit()).toBeDisabled();
    });

    // প্রতিটি সারিতে ক্লায়েন্টের প্যাকেজের ক্রয় মূল্য নিজের কলামে দেখায়।
    it("Bulk recharge: shows a Buying price column with each client's buying price", () => {
        renderDialog();

        expect(screen.getByText("client.bulk_recharge.buying_price")).toBeInTheDocument();
        const karim = screen.getByRole("checkbox", { name: "Karim" }).closest("label") as HTMLElement;
        const sohel = screen.getByRole("checkbox", { name: "Sohel" }).closest("label") as HTMLElement;
        expect(within(karim).getByText("600", { selector: "div" })).toBeInTheDocument();
        expect(within(sohel).getByText("300", { selector: "div" })).toBeInTheDocument();
    });

    // টার্মিনেশন তারিখের শিরোনামে ক্লিক করলে তালিকা উল্টো ক্রমে (পরেরটি আগে) চাওয়া হয়, আবার ক্লিকে আগের ক্রমে ফেরে।
    it("Bulk recharge: clicking the Termination date heading asks for latest first, then soonest first again", async () => {
        const user = renderDialog();
        expect(api.queryOptions).toMatchObject({ params: { filter: "expiring", sort: "asc" } });

        await user.click(screen.getByRole("button", { name: "client.bulk_recharge.sort.asc" }));
        expect(api.queryOptions).toMatchObject({ params: { filter: "expiring", sort: "desc" } });

        await user.click(screen.getByRole("button", { name: "client.bulk_recharge.sort.desc" }));
        expect(api.queryOptions).toMatchObject({ params: { sort: "asc" } });
    });

    // শুরুতে ৭ দিন চাওয়া হয়; মেনু থেকে "আজ" বা ৩ দিন বাছলে সেই দিন পাঠানো হয়, চিপের লেখা বদলায় এবং তালিকা "মেয়াদ শেষ হচ্ছে"-তে ফেরে।
    it("Bulk recharge: expiring days start at 7, and picking Today or 3 days from the menu asks for that many days", async () => {
        const user = renderDialog();
        expect(api.queryOptions).toMatchObject({ params: { filter: "expiring", days: 7 } });
        expect(screen.getByRole("button", { name: /filters\.expiring_in \{"count":7\} · 2/ })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "client.bulk_recharge.filters.expired · 1" }));
        expect(api.queryOptions).toMatchObject({ params: { filter: "expired", days: 7 } });

        await user.click(screen.getByRole("button", { name: "client.bulk_recharge.expiring_days" }));
        expect(screen.getAllByRole("menuitem")).toHaveLength(11);
        await user.click(screen.getByRole("menuitem", { name: 'client.bulk_recharge.filters.expiring_in {"count":3}' }));
        expect(api.queryOptions).toMatchObject({ params: { filter: "expiring", days: 3 } });
        expect(screen.getByRole("button", { name: /filters\.expiring_in \{"count":3\}/ })).toHaveAttribute("aria-pressed", "true");

        await user.click(screen.getByRole("button", { name: "client.bulk_recharge.expiring_days" }));
        await user.click(screen.getByRole("menuitem", { name: "client.bulk_recharge.filters.expiring_today" }));
        expect(api.queryOptions).toMatchObject({ params: { filter: "expiring", days: 0 } });
    });

    // অবস্থা Inactive বাছলে শুধু নিষ্ক্রিয় ক্লায়েন্ট চাওয়া হয়; "All status"-এ ফিরলে status পাঠানো হয় না।
    it("Bulk recharge: choosing Inactive asks for inactive clients only, and both statuses sends no status", async () => {
        const user = renderDialog();
        const status = screen.getByRole("combobox", { name: "client.bulk_recharge.status" });
        expect((api.queryOptions?.params as Record<string, unknown>).status).toBeUndefined();

        await user.selectOptions(status, "inactive");
        expect(api.queryOptions).toMatchObject({ params: { status: "inactive" } });

        await user.selectOptions(status, "active");
        expect(api.queryOptions).toMatchObject({ params: { status: "active" } });

        await user.selectOptions(status, "all");
        expect((api.queryOptions?.params as Record<string, unknown>).status).toBeUndefined();
    });

    // টার্মিনেশন শুরুতে Auto থাকে; Manual বাছলে শুধু হাতে বন্ধ করা ক্লায়েন্ট চাওয়া হয়, "All termination"-এ termination পাঠানো হয় না।
    it("Bulk recharge: termination starts on Auto, Manual asks for manual clients only, and both sends no termination", async () => {
        const user = renderDialog();
        const termination = screen.getByRole("combobox", { name: "client.bulk_recharge.termination" });
        expect(termination).toHaveValue("auto");
        expect(api.queryOptions).toMatchObject({ params: { termination: "auto" } });

        await user.selectOptions(termination, "manual");
        expect(api.queryOptions).toMatchObject({ params: { termination: "manual" } });

        await user.selectOptions(termination, "all");
        expect((api.queryOptions?.params as Record<string, unknown>).termination).toBeUndefined();
    });

    // দুইজন বেছে ৩০ দিন রাখলে মোট খরচ ক্রয়মূল্য অনুযায়ী হয় এবং একসাথে পাঠানো হয়।
    it("Bulk recharge: send every selected client with the chosen days, priced at the buying price", async () => {
        const user = renderDialog();

        await user.click(screen.getByRole("checkbox", { name: "Karim" }));
        await user.click(screen.getByRole("checkbox", { name: "Sohel" }));
        await user.click(screen.getByRole("button", { name: /client\.bulk_recharge\.days_short \{"count":15\}/ }));

        // Karim 600 / 30 x 15 = 300, Sohel 300 / 30 x 15 = 150; the top-right chip shows the total.
        expect(within(screen.getByTestId("header-action")).getByText("450")).toBeInTheDocument();
        expect(within(screen.getByTestId("header-action")).getByText("550")).toBeInTheDocument();
        await user.click(submit());

        expect(api.mutate).toHaveBeenCalledWith({ client_uuids: ["c-1", "c-2"], days: 15 });
    });

    // উপরের মাঝখানের চিপে বর্তমান ওয়ালেট ব্যালেন্স দেখায়।
    it("Bulk recharge: show the current wallet balance in the chip at the top centre", () => {
        renderDialog();

        const centre = screen.getByTestId("header-center");
        expect(within(centre).getByText("client.bulk_recharge.balance")).toBeInTheDocument();
        expect(within(centre).getByText("1,000")).toBeInTheDocument();
    });

    // ওয়ালেটে টাকা কম থাকলে কারণ দেখায় এবং রিচার্জ বোতাম বন্ধ থাকে।
    it("Bulk recharge: block the recharge and say why when the wallet cannot cover it", async () => {
        // One less than Karim's cost for the default days.
        api.balance = priceForDays(600, DEFAULT_DAYS) - 1;
        const user = renderDialog();

        await user.click(screen.getByRole("checkbox", { name: "Karim" }));

        expect(screen.getByText("client.bulk_recharge.errors.balance")).toBeInTheDocument();
        expect(submit()).toBeDisabled();
    });

    // ইনভয়েস সেটিং চালু এবং প্যাকেজ মূল্য না থাকলে সেই ক্লায়েন্ট বাছাই করা যায় না।
    it("Bulk recharge: keep a client with no package price out of reach when invoices are made", () => {
        setList([client({ uuid: "c-1", name: "Karim", price: 0 }), client({ uuid: "c-2", name: "Sohel" })], true);
        renderDialog();

        expect(screen.getByRole("checkbox", { name: "Karim" })).toBeDisabled();
        expect(screen.getByRole("checkbox", { name: "Sohel" })).not.toBeDisabled();
        expect(screen.getByText("client.bulk_recharge.no_price")).toBeInTheDocument();
        expect(screen.getByText("client.bulk_recharge.note_invoice")).toBeInTheDocument();
    });

    // "অন্য দিন" বক্সে ভুল সংখ্যা দিলে রিচার্জ বন্ধ থাকে।
    it("Bulk recharge: refuse a wrong number of days typed in the other box", async () => {
        const user = renderDialog();

        await user.click(screen.getByRole("checkbox", { name: "Karim" }));
        await user.type(screen.getByRole("textbox", { name: "client.bulk_recharge.other_days" }), "0");

        expect(screen.getByText("client.bulk_recharge.errors.days")).toBeInTheDocument();
        expect(submit()).toBeDisabled();
    });

    // "এই পেজের সব" চাপলে শুধু রিচার্জযোগ্য ক্লায়েন্টরা বাছাই হয়।
    it("Bulk recharge: select every client on the page that can be recharged", async () => {
        setList([client({ uuid: "c-1", name: "Karim" }), client({ uuid: "c-2", name: "Sohel", buying_price: 0 })]);
        const user = renderDialog();

        await user.click(screen.getByRole("checkbox", { name: "client.bulk_recharge.select_page" }));
        await user.click(submit());

        expect(api.mutate).toHaveBeenCalledWith({ client_uuids: ["c-1"], days: DEFAULT_DAYS });
    });
});

describe("Bulk recharge cost", () => {
    // খরচ = মাসিক মূল্য / ৩০ × দিন, দুই দশমিকে, API-র মতোই।
    it("Bulk recharge cost: price the days like the API and move the end date from today when it has passed", () => {
        expect(priceForDays(600, 15)).toBe(300);
        expect(priceForDays(500, 7)).toBe(116.67);
        expect(priceForDays(0, 30)).toBe(0);
        expect(parseDays("45")).toBe(45);
        expect(parseDays("0")).toBeNull();
        expect(parseDays("4000")).toBeNull();
        expect(nextEndDate("2026-12-02", "2026-11-30", 30)).toBe("2027-01-01");
        expect(nextEndDate("2026-11-20", "2026-11-30", 30)).toBe("2026-12-30");
        expect(nextEndDate(null, "2026-11-30", 7)).toBe("2026-12-07");
    });
});
