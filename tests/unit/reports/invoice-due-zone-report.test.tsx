import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import InvoiceDueZoneReport from "@/components/reports/invoice-due-zone/invoice-due-zone-report";

const queryCalls = vi.hoisted(() => [] as Array<{ url: string; params?: Record<string, string> }>);

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, options?: Record<string, string>) => (options?.zone ? `${key}:${options.zone}` : key),
    }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: () => false }),
}));

vi.mock("@/components/display-count", () => ({
    default: ({ amount }: { amount: number }) => <span>{`৳${amount}`}</span>,
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: ({ url, params }: { url: string; params?: Record<string, string> }) => {
        queryCalls.push({ url, params });
        if (url === "reports/invoice-due-zone") {
            return {
                data: {
                    success: true,
                    data: {
                        zones: [
                            { zone_id: 3, zone: "North", invoices: 2, clients: 1, due_amount: 1100 },
                            { zone_id: null, zone: null, invoices: 1, clients: 1, due_amount: 200 },
                        ],
                        total: { invoices: 3, clients: 2, due_amount: 1300 },
                    },
                },
                isLoading: false,
                isFetching: false,
                error: null,
            };
        }
        return {
            data: {
                success: true,
                data: {
                    data: [
                        {
                            uuid: "b-1",
                            trackID: "INV-1",
                            status: "partial",
                            create_date: "2026-12-01",
                            due_date: "2026-12-10",
                            amount: 1000,
                            paid: 400,
                            due_amount: 600,
                            client: { uuid: "c-1", name: "Alpha", client_id: "1", phone: "017", pppoe_username: "alpha" },
                            zone: { id: 3, name: "North" },
                        },
                    ],
                    pagination: { total: 1, count: 1, per_page: 10, current_page: 1, total_pages: 1 },
                },
            },
            isLoading: false,
            isFetching: false,
            error: null,
            setCurrentPage: vi.fn(),
        };
    },
}));

type MockTableProps = {
    data: Array<Record<string, unknown>>;
    columns: Array<ColumnDef<Record<string, unknown>>>;
    toolbar?: boolean | DataTableToolbarConfig;
    setFilter?: (query: string) => void;
    queryKey?: string;
};

// Renders each cell, the title and a button per filter query the tests send.
vi.mock("@/components/data-table/data-table", () => ({
    DataTable: ({ data, columns, toolbar, setFilter, queryKey }: MockTableProps) => {
        const config = typeof toolbar === "object" ? toolbar : {};
        const query = queryKey === "invoice-due-zone" ? "create_date=2026-11-01,2026-11-30" : "any=alpha";
        return (
            <section data-testid={queryKey}>
                <h2>{config.title}</h2>
                <button type="button" onClick={() => setFilter?.(query)}>{`filter-${queryKey}`}</button>
                {data.map((row, index) => (
                    <div key={index} data-testid={`${queryKey}-row`}>
                        {columns.map((column, columnIndex) => {
                            const cell = column.cell;
                            if (typeof cell !== "function") return null;
                            return <span key={columnIndex}>{cell({ row: { original: row } } as never)}</span>;
                        })}
                    </div>
                ))}
            </section>
        );
    },
}));

const lastCall = (url: string) => [...queryCalls].reverse().find((call) => call.url === url);

beforeEach(() => {
    queryCalls.length = 0;
});

describe("InvoiceDueZoneReport", () => {
    // রিপোর্ট খুললে প্রথমে "সব জোন" সারিতে মোট বকেয়া, তারপর প্রতিটি জোন ও "জোন নেই" সারি দেখায় এবং বিলের তালিকা সব জোনের জন্য আসে কিনা যাচাই।
    it("Open the report: All zones comes first with the total, then each zone, and the bill list covers every zone", () => {
        render(<InvoiceDueZoneReport />);

        const zoneRows = screen.getAllByTestId("invoice-due-zone-row");
        expect(zoneRows.map((row) => row.textContent)).toEqual([
            "invoice_due_zone.all_zones32৳1300",
            "North21৳1100",
            "invoice_due_zone.no_zone11৳200",
        ]);
        expect(lastCall("reports/invoice-due-zone/invoices")?.params).toEqual({});
        expect(screen.getByText("invoice_due_zone.bills_title:invoice_due_zone.all_zones")).toBeInTheDocument();
    });

    // কোনো জোনে ক্লিক করলে বকেয়া বিল ট্যাব খোলে, তালিকা সেই জোনের জন্য আসে ও শিরোনামে জোনের নাম থাকে; "জোন নেই" ক্লিক করলে none পাঠায় কিনা যাচাই।
    it("Click a zone: the Due bills tab opens with that zone's bills, and No zone asks for bills without a zone", async () => {
        const user = userEvent.setup();
        render(<InvoiceDueZoneReport />);

        await user.click(screen.getByRole("button", { name: "North" }));
        expect(lastCall("reports/invoice-due-zone/invoices")?.params).toEqual({ zone_id: "3" });
        expect(screen.getByText("invoice_due_zone.bills_title:North")).toBeVisible();
        expect(screen.getByRole("tab", { name: "invoice_due_zone.tabs.bills" })).toHaveAttribute("aria-selected", "true");

        await user.click(screen.getByRole("tab", { name: "invoice_due_zone.tabs.zones" }));
        expect(screen.getByRole("button", { name: "North" })).toHaveAttribute("aria-pressed", "true");

        await user.click(screen.getByRole("button", { name: "invoice_due_zone.no_zone" }));
        expect(lastCall("reports/invoice-due-zone/invoices")?.params).toEqual({ zone_id: "none" });
    });

    // জোন টেবিলের তারিখ ফিল্টার দুই তালিকাতেই যায়, আর বিলের খোঁজ শুধু বিলের তালিকায় যায় কিনা যাচাই।
    it("Filter by invoice date: both lists use it; search the bills: only the bill list uses it", async () => {
        const user = userEvent.setup();
        render(<InvoiceDueZoneReport />);

        await user.click(screen.getByRole("button", { name: "filter-invoice-due-zone" }));
        await user.click(screen.getByRole("tab", { name: "invoice_due_zone.tabs.bills" }));
        await user.click(screen.getByRole("button", { name: "filter-invoice-due-zone-invoices" }));

        expect(lastCall("reports/invoice-due-zone")?.params).toEqual({ create_date: "2026-11-01,2026-11-30" });
        expect(lastCall("reports/invoice-due-zone/invoices")?.params).toEqual({
            create_date: "2026-11-01,2026-11-30",
            any: "alpha",
        });
    });

    // রিপোর্ট প্রথমে জোন ট্যাবে খোলে, বিলের তালিকা লুকানো থাকে; ট্যাব বদলালে অন্য তালিকা দেখায় কিনা যাচাই।
    it("Open the report: the Due by zone tab shows first, and switching tabs shows the other list", async () => {
        const user = userEvent.setup();
        render(<InvoiceDueZoneReport />);

        expect(screen.getByRole("tab", { name: "invoice_due_zone.tabs.zones" })).toHaveAttribute("aria-selected", "true");
        expect(screen.getByTestId("invoice-due-zone")).toBeVisible();
        expect(screen.getByTestId("invoice-due-zone-invoices")).not.toBeVisible();

        await user.click(screen.getByRole("tab", { name: "invoice_due_zone.tabs.bills" }));
        expect(screen.getByTestId("invoice-due-zone")).not.toBeVisible();
        expect(screen.getByTestId("invoice-due-zone-invoices")).toBeVisible();
    });

    // প্রতিটি বিলে বিলের পরিমাণ, পরিশোধ ও এখনো বকেয়া টাকা আলাদা দেখায় কিনা যাচাই।
    it("Show a part paid bill: its amount, what was paid and what is still owed", () => {
        render(<InvoiceDueZoneReport />);

        const bill = screen.getByTestId("invoice-due-zone-invoices-row");
        expect(bill).toHaveTextContent("INV-1");
        expect(bill).toHaveTextContent("Alpha");
        expect(bill).toHaveTextContent("৳1000");
        expect(bill).toHaveTextContent("৳400");
        expect(bill).toHaveTextContent("৳600");
    });
});
