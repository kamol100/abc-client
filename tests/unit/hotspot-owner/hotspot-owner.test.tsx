import type { ReactElement } from "react";
import { render, screen, within } from "@testing-library/react";
import type { CellContext } from "@tanstack/react-table";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HotspotOwnerView from "@/components/hotspot-owner/hotspot-owner-view";
import type { HotspotOwnerOverview, HotspotOwnerZone } from "@/components/hotspot-owner/hotspot-owner-type";
import { HotspotZoneColumns } from "@/components/hotspot-zones/hotspot-zone-column";
import type { HotspotZoneRow } from "@/components/hotspot-zones/hotspot-zone-type";

const api = vi.hoisted(() => ({ answers: {} as Record<string, unknown>, queries: [] as Array<{ url: string; queryKey: unknown }> }));
const permissions = vi.hoisted(() => ({ denied: [] as string[] }));
const chips = vi.hoisted(() => ({ last: [] as Array<{ key: string; amount: number }> }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) =>
            values && Object.keys(values).length > 0 ? `${key}:${JSON.stringify(values)}` : key,
        i18n: { language: "en" },
    }),
}));
vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => !permissions.denied.includes(name) }),
}));
vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string; queryKey: unknown }) => {
        api.queries.push(options);
        const answer = api.answers[options.url];
        return { data: answer === undefined ? undefined : { data: answer }, isLoading: answer === undefined, isError: false };
    },
}));
vi.mock("@/hooks/use-api-mutation", () => ({ default: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) }));
// The pieces the page puts together are tested on their own; here only what the page gives them.
vi.mock("@/components/stat-chips", () => ({
    default: ({ items }: { items: Array<{ key: string; amount: number }> }) => {
        chips.last = items;
        return <div data-testid="chips" />;
    },
}));
vi.mock("@/components/hotspot-vouchers/hotspot-voucher-batch-table", () => ({ default: () => <div data-testid="batches" /> }));
vi.mock("@/components/hotspot-sales/hotspot-voucher-sell-form", () => ({ default: () => <button type="button">sell</button> }));
vi.mock("@/components/my-tooltip", () => ({
    default: ({ children, content }: { children: React.ReactNode; content: React.ReactNode }) => (
        <span>
            {children}
            <span data-testid="tooltip">{content}</span>
        </span>
    ),
}));
vi.mock("@/components/data-table/row-actions/row-actions", () => ({ RowActions: () => null }));
vi.mock("@/components/data-table/row-actions/delete-row-action", () => ({ deleteRowAction: () => ({ key: "delete" }) }));
vi.mock("@/components/hotspot-zones/hotspot-zone-form", () => ({ default: () => null }));
vi.mock("@/components/hotspot-zones/hotspot-zone-login-page-dialog", () => ({ default: () => null }));

const ZONE: HotspotOwnerZone = {
    id: "zone-green",
    name: "Green View",
    wifi_name: "Green View WiFi",
    state: "running",
    online_sale: true,
    router_error: null,
    unused: 31,
    online: 9,
    sold_today: 18,
    amount_today: 360,
    profit_today: 108,
    packages: [
        { id: "pack-hour", name: "1 hour", download_mbps: 5, validity_value: 1, validity_unit: "hours", data_limit_gb: null, devices: 1, price: 10, reseller_price: 7, cost: 7, profit: 3 },
        { id: "pack-day", name: "1 day", download_mbps: 5, validity_value: 1, validity_unit: "days", data_limit_gb: null, devices: 1, price: 20, reseller_price: 14, cost: 14, profit: 6 },
    ],
};

const OWNER: HotspotOwnerOverview = {
    wallet: { balance: 3450, credit: 0 },
    totals: { unused: 31, online: 9, sold_today: 18, amount_today: 360, profit_today: 108 },
    zones: [ZONE],
};

function renderCell<Row>(columns: Array<{ id?: string; accessorKey?: unknown; cell?: unknown }>, columnId: string, row: Row) {
    const column = columns.find((item) => (item.accessorKey ?? item.id) === columnId);
    if (!column || typeof column.cell !== "function") throw new Error(`missing column ${columnId}`);

    return render(column.cell({ row: { original: row } } as unknown as CellContext<Row, unknown>) as ReactElement);
}

beforeEach(() => {
    api.answers = {};
    api.queries = [];
    permissions.denied = [];
    chips.last = [];
});

describe("my hotspot", () => {
    // মালিকের পেজে ওয়ালেট, আজকের হিসাব ও জোনের প্যাকেজের দাম, খরচ ও লাভ দেখায় কি না যাচাই করি।
    it("Zone owner: shows the wallet and today's figures, and each package with its price, cost and profit", () => {
        api.answers["hotspot-vouchers/owner"] = OWNER;

        render(<HotspotOwnerView />);

        expect(api.queries[0]).toMatchObject({ url: "hotspot-vouchers/owner", queryKey: ["hotspot-vouchers", "owner"] });
        expect(chips.last.map((chip) => [chip.key, chip.amount])).toEqual([
            ["wallet", 3450],
            ["unused", 31],
            ["online", 9],
            ["amount", 360],
            ["profit", 108],
        ]);
        const zone = within(screen.getByTestId("owner-zone"));
        expect(zone.getByText("Green View")).toBeInTheDocument();
        expect(zone.getByText("Green View WiFi")).toBeInTheDocument();
        expect(zone.getByText("hotspot.zone.state.running")).toBeInTheDocument();
        expect(zone.getByText("hotspot.owner.package.cost")).toBeInTheDocument();
        expect(zone.getByText('hotspot.voucher.card.price:{"price":"14"}')).toBeInTheDocument();
        expect(zone.getByText('hotspot.voucher.card.price:{"price":"6"}')).toBeInTheDocument();
        expect(screen.getByText("hotspot.owner.note_owner")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "sell" })).toBeInTheDocument();
        expect(screen.getByTestId("batches")).toBeInTheDocument();
    });

    // কোম্পানির স্টাফের জন্য ওয়ালেট শূন্য থাকে এবং খরচ ও লাভের কলাম থাকে না কি না যাচাই করি।
    it("Company staff: has no wallet figure and no cost or profit columns", () => {
        api.answers["hotspot-vouchers/owner"] = { ...OWNER, wallet: null };

        render(<HotspotOwnerView />);

        expect(chips.last[0]).toMatchObject({ key: "wallet", amount: 0 });
        expect(screen.queryByText("hotspot.owner.package.cost")).toBeNull();
        expect(screen.queryByText("hotspot.owner.package.profit")).toBeNull();
        expect(screen.getByText("hotspot.owner.note_company")).toBeInTheDocument();
    });

    // রাউটার সাড়া না দিলে জোনের কার্ডে সতর্কবার্তা ও কারণ দেখায় কি না যাচাই করি।
    it("Zone whose router does not answer: says so on the zone, with the reason", () => {
        api.answers["hotspot-vouchers/owner"] = { ...OWNER, zones: [{ ...ZONE, router_error: "The router \"Core\" cannot be reached.", packages: [] }] };

        render(<HotspotOwnerView />);

        expect(screen.getByText("hotspot.zone.router_no_answer")).toBeInTheDocument();
        expect(screen.getByTestId("tooltip").textContent).toBe('The router "Core" cannot be reached.');
        expect(screen.getByText("hotspot.owner.no_packages")).toBeInTheDocument();
    });

    // লোড হওয়ার সময় ও কোনো জোন না থাকলে পেজের কাঠামো একই থাকে কি না যাচাই করি।
    it("Loading, and no zone yet: keeps the figures and the batch list in place", () => {
        const loading = render(<HotspotOwnerView />);
        expect(screen.getByTestId("chips")).toBeInTheDocument();
        expect(screen.getByTestId("batches")).toBeInTheDocument();
        expect(screen.queryByTestId("owner-zone")).toBeNull();
        expect(screen.queryByTestId("owner-empty")).toBeNull();
        loading.unmount();

        api.answers["hotspot-vouchers/owner"] = { wallet: { balance: 0, credit: 0 }, totals: { unused: 0, online: 0, sold_today: 0, amount_today: 0, profit_today: 0 }, zones: [] };
        render(<HotspotOwnerView />);
        expect(screen.getByTestId("owner-empty")).toHaveTextContent("hotspot.owner.no_zones");
    });

    // ভাউচার তৈরির অনুমতি না থাকলে বিক্রির বোতাম থাকে না কি না যাচাই করি।
    it("Without the permission to make vouchers: shows no sell button", () => {
        permissions.denied = ["hotspot-vouchers.create"];
        api.answers["hotspot-vouchers/owner"] = OWNER;

        render(<HotspotOwnerView />);

        expect(screen.queryByRole("button", { name: "sell" })).toBeNull();
    });
});

describe("zone owner on the zones list", () => {
    const zone = { id: "zone-green", name: "Green View", state: "running", reseller: { id: 9, name: "Hasan Net" }, owner_has_access: true } as unknown as HotspotZoneRow;

    // মালিক হটস্পট স্ক্রিন খুলতে না পারলে জোন তালিকায় সতর্কবার্তা দেখায় কি না যাচাই করি।
    it("Owner without the hotspot add-on: warns under the owner's name, with what to do", () => {
        renderCell(HotspotZoneColumns, "owner", { ...zone, owner_has_access: false });

        expect(screen.getByText("Hasan Net")).toBeInTheDocument();
        expect(screen.getByText("hotspot.zone.owner.no_access")).toBeInTheDocument();
        expect(screen.getByTestId("tooltip").textContent).toBe("hotspot.zone.owner.no_access_tooltip");
    });

    // মালিকের অনুমতি থাকলে সাধারণ "রিসেলার" লেখা দেখায় কি না যাচাই করি।
    it("Owner with the add-on: shows the plain owner line", () => {
        renderCell(HotspotZoneColumns, "owner", zone);

        expect(screen.getByText("hotspot.zone.owner.reseller")).toBeInTheDocument();
        expect(screen.queryByText("hotspot.zone.owner.no_access")).toBeNull();
    });
});
