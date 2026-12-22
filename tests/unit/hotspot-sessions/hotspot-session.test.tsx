import type { ReactElement, ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CellContext } from "@tanstack/react-table";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DropdownFieldConfig } from "@/components/form-builder/types";
import { HotspotSessionColumns } from "@/components/hotspot-sessions/hotspot-session-column";
import HotspotSessionFilterSchema from "@/components/hotspot-sessions/hotspot-session-filter-schema";
import { HotspotSessionReadingText, HotspotSessionRefresh } from "@/components/hotspot-sessions/hotspot-session-reading";
import {
    HotspotSessionRowSchema,
    oldestReading,
    secondsLeft,
    type HotspotSessionRow,
    type HotspotSessionZone,
} from "@/components/hotspot-sessions/hotspot-session-type";
import { HotspotZoneColumns } from "@/components/hotspot-zones/hotspot-zone-column";
import type { HotspotZoneRow } from "@/components/hotspot-zones/hotspot-zone-type";

type MutationOptions = { url: string; invalidateKeys?: string; onSuccess?: (data: unknown) => void };

const mutation = vi.hoisted(() => ({ options: [] as MutationOptions[], mutate: vi.fn() }));
const rowActions = vi.hoisted(() => ({ last: [] as Array<{ key: string; visible?: boolean; permitted?: boolean }> }));
const permissions = vi.hoisted(() => ({ denied: [] as string[] }));
const toasts = vi.hoisted(() => ({ warning: vi.fn(), success: vi.fn(), error: vi.fn() }));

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

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: MutationOptions) => {
        mutation.options.push(options);
        return { mutate: mutation.mutate, mutateAsync: vi.fn(), isPending: false };
    },
}));
vi.mock("react-toastify", () => ({ toast: toasts }));

// The row actions and the zone form reach the API client; only what they are told is under test.
vi.mock("@/components/data-table/row-actions/row-actions", () => ({
    RowActions: ({ actions }: { actions: Array<{ key: string; visible?: boolean; permitted?: boolean }> }) => {
        rowActions.last = actions;
        return null;
    },
}));
vi.mock("@/components/data-table/row-actions/delete-row-action", () => ({ deleteRowAction: () => ({ key: "delete" }) }));
vi.mock("@/components/hotspot-zones/hotspot-zone-form", () => ({ default: () => null }));

vi.mock("@/components/my-tooltip", () => ({
    default: ({ children, content }: { children: ReactNode; content: ReactNode }) => (
        <span>
            {children}
            <span data-testid="tooltip">{content}</span>
        </span>
    ),
}));
vi.mock("@/components/my-button", () => ({
    default: ({ onClick, "aria-label": label }: { onClick?: () => void; "aria-label"?: string }) => (
        <button type="button" onClick={onClick}>
            {label}
        </button>
    ),
}));

const SESSION: HotspotSessionRow = {
    id: 41,
    online: true,
    mac: "D4:6A:00:00:00:91",
    ip: "10.30.0.37",
    started_at: "2026-12-22T08:00:00.000000Z",
    ended_at: null,
    seconds: 7800,
    download_bytes: 1024 * 1024 * 900,
    upload_bytes: 1024 * 1024 * 124,
    voucher: {
        id: "voucher-uuid",
        code: "CH-482135",
        phone: null,
        status: "in_use",
        ends_at: null,
        bytes_used: 1024 * 1024 * 1024 * 6,
        data_limit_gb: null,
        package: "1 day",
    },
    zone: { id: "zone-city", name: "City Hostel" },
    reseller: null,
    manageable: true,
};

const ZONE: HotspotSessionZone = { id: "zone-city", name: "City Hostel", router_read_at: "2026-12-22T10:00:00.000000Z", router_error: null };

/** Draws one cell of a list for this row. */
function renderCell<Row>(columns: Array<{ id?: string; accessorKey?: unknown; cell?: unknown }>, columnId: string, row: Row) {
    const column = columns.find((item) => (item.accessorKey ?? item.id) === columnId);
    if (!column || typeof column.cell !== "function") throw new Error(`missing column ${columnId}`);

    return render(column.cell({ row: { original: row } } as unknown as CellContext<Row, unknown>) as ReactElement);
}

const withVoucher = (voucher: Partial<NonNullable<HotspotSessionRow["voucher"]>>): HotspotSessionRow => ({
    ...SESSION,
    voucher: { ...SESSION.voucher!, ...voucher },
});

beforeEach(() => {
    mutation.options = [];
    mutation.mutate.mockReset();
    rowActions.last = [];
    permissions.denied = [];
    toasts.warning.mockReset();
    toasts.success.mockReset();
});

describe("hotspot session values", () => {
    // API যে সারি পাঠায় তা থেকে সংখ্যা ও অজানা ফিল্ড ঠিকভাবে পড়া হয় কি না যাচাই করি।
    it("Session row from the API: reads numbers sent as text and keeps fields it does not know", () => {
        const row = HotspotSessionRowSchema.parse({ ...SESSION, id: "41", seconds: "7800", extra: "kept" });

        expect(row.id).toBe(41);
        expect(row.seconds).toBe(7800);
        expect((row as Record<string, unknown>).extra).toBe("kept");
    });

    // ভাউচারের শেষ সময় থেকে বাকি সেকেন্ড ঠিক হিসাব হয় কি না যাচাই করি।
    it("Time left: counts the seconds to the voucher's end, 0 once it is over, nothing when it has no end", () => {
        const now = new Date("2026-12-22T10:00:00Z").getTime();

        expect(secondsLeft("2026-12-22T10:08:00Z", now)).toBe(480);
        expect(secondsLeft("2026-12-22T09:00:00Z", now)).toBe(0);
        expect(secondsLeft(null, now)).toBeNull();
        expect(secondsLeft("not a date", now)).toBeNull();
    });

    // কয়েকটি জোনের মধ্যে সবচেয়ে পুরোনো পড়ার সময়টি নেওয়া হয় কি না যাচাই করি।
    it("Last reading: takes the oldest reading of the zones, and none when a zone was never read", () => {
        const later = { ...ZONE, id: "zone-bus", router_read_at: "2026-12-22T10:00:40.000000Z" };

        expect(oldestReading([later, ZONE])).toBe(ZONE.router_read_at);
        expect(oldestReading([ZONE, { ...later, router_read_at: null }])).toBeNull();
        expect(oldestReading([])).toBeNull();
    });
});

describe("hotspot session filter", () => {
    // ফিল্টারে সেশনের নিজস্ব জোন তালিকা ও দুইটি অবস্থা আছে কি না যাচাই করি।
    it("Filter: searches, offers the zones the reader may see, and the two states", () => {
        const fields = HotspotSessionFilterSchema();
        const zone = fields.find((item) => item.name === "zone_id") as DropdownFieldConfig;
        const status = fields.find((item) => item.name === "status") as DropdownFieldConfig;

        expect(fields.map((item) => item.name)).toEqual(["search", "zone_id", "status"]);
        expect(zone.api).toBe("/hotspot-sessions/zones");
        expect(status.options).toEqual([
            { value: "online", label: "hotspot.session.state.online" },
            { value: "ended", label: "hotspot.session.state.ended" },
        ]);
    });
});

describe("hotspot session list cells", () => {
    // কোডের নিচে ক্রেতার ফোন নম্বর থাকলে দেখায় কি না যাচাই করি।
    it("Code: shows the voucher code, and the buyer's phone under it when there is one", () => {
        renderCell(HotspotSessionColumns, "code", withVoucher({ phone: "01700000000" }));

        expect(screen.getByText("CH-482135")).toBeInTheDocument();
        expect(screen.getByText("01700000000")).toBeInTheDocument();
    });

    // রিসেলারের জোন হলে জোনের নিচে রিসেলারের নাম দেখায় কি না যাচাই করি।
    it("Zone: names the zone, and its owner when a reseller sells there", () => {
        renderCell(HotspotSessionColumns, "zone", { ...SESSION, reseller: { id: 9, name: "Green View" } });

        expect(screen.getByText("City Hostel")).toBeInTheDocument();
        expect(screen.getByText("Green View")).toBeInTheDocument();
    });

    // অনলাইন ও শেষ হওয়া সেশনের অবস্থা আলাদা দেখায় কি না যাচাই করি।
    it.each([
        [true, "hotspot.session.state.online"],
        [false, "hotspot.session.state.ended"],
    ])("State (online %s): shows %s", (online, label) => {
        renderCell(HotspotSessionColumns, "state", { ...SESSION, online, ended_at: online ? null : "2026-12-22T09:00:00.000000Z" });

        expect(screen.getByText(label)).toBeInTheDocument();
    });

    // সেশনের সময়কাল ঘণ্টা ও মিনিটে দেখায় কি না যাচাই করি।
    it("Online for: shows the session's time in its two largest units", () => {
        renderCell(HotspotSessionColumns, "duration", SESSION);

        expect(screen.getByText('monitoring.duration.h:{"count":2} monitoring.duration.m:{"count":10}')).toBeInTheDocument();
    });

    // ভাউচারের বাকি সময়, সময় শেষ, বা এখনো শুরু হয়নি অবস্থা ঠিক দেখায় কি না যাচাই করি।
    it("Time left: shows what the voucher has left, 'time is over' for a finished one, a dash without an end", () => {
        const inTwoHours = new Date(Date.now() + 2 * 3600 * 1000 + 30_000).toISOString();

        const left = renderCell(HotspotSessionColumns, "time_left", withVoucher({ ends_at: inTwoHours }));
        expect(left.container.textContent).toContain('monitoring.duration.h:{"count":2}');
        left.unmount();

        const over = renderCell(HotspotSessionColumns, "time_left", withVoucher({ status: "finished", ends_at: inTwoHours }));
        expect(screen.getByText("hotspot.session.time_over")).toBeInTheDocument();
        over.unmount();

        const past = renderCell(HotspotSessionColumns, "time_left", withVoucher({ ends_at: "2020-01-01T00:00:00Z" }));
        expect(screen.getByText("hotspot.session.time_over")).toBeInTheDocument();
        past.unmount();

        renderCell(HotspotSessionColumns, "time_left", SESSION);
        expect(screen.getByText("—")).toBeInTheDocument();
    });

    // সেশনের ডেটা, আর সীমা থাকলে ভাউচারের মোট ব্যবহার দেখায় কি না যাচাই করি।
    it("Data used: adds download and upload, and shows the voucher's use of its limit when it has one", () => {
        const plain = renderCell(HotspotSessionColumns, "data", SESSION);
        expect(screen.getByText("1 GB")).toBeInTheDocument();
        expect(plain.container.textContent).not.toContain("hotspot.session.data_of_limit");
        plain.unmount();

        renderCell(HotspotSessionColumns, "data", withVoucher({ data_limit_gb: 20 }));
        expect(screen.getByText('hotspot.session.data_of_limit:{"used":"6 GB","limit":20}')).toBeInTheDocument();
    });

    // ডিভাইস বা আইপি না থাকলে ড্যাশ দেখায় কি না যাচাই করি।
    it.each(["device", "ip"])("%s missing: shows a dash", (column) => {
        renderCell(HotspotSessionColumns, column, { ...SESSION, mac: null, ip: null });

        expect(screen.getByText("—")).toBeInTheDocument();
    });
});

describe("hotspot session disconnect", () => {
    // কেবল নিজের জোনের অনলাইন সেশনেই বিচ্ছিন্ন করার বোতাম থাকে কি না যাচাই করি।
    it("Disconnect: offered for a session the reader's side may end, hidden for the others", () => {
        renderCell(HotspotSessionColumns, "actions", SESSION);
        expect(rowActions.last).toMatchObject([{ key: "disconnect", visible: true, permitted: true }]);

        renderCell(HotspotSessionColumns, "actions", { ...SESSION, manageable: false });
        expect(rowActions.last).toMatchObject([{ key: "disconnect", visible: false }]);
    });

    // অনুমতি না থাকলে বিচ্ছিন্ন করার বোতাম অনুমোদিত নয় কি না যাচাই করি।
    it("Disconnect without the permission: is not permitted", () => {
        permissions.denied = ["hotspot-sessions.disconnect"];

        renderCell(HotspotSessionColumns, "actions", SESSION);

        expect(rowActions.last).toMatchObject([{ key: "disconnect", permitted: false }]);
    });
});

describe("hotspot router reading", () => {
    // জোন লোড হওয়ার সময় লাইনের জায়গা ধরে রাখা হয় কি না যাচাই করি।
    it("Zones loading: keeps the line's place without text", () => {
        const { container } = render(<HotspotSessionReadingText zones={[]} isLoading />);

        expect(container.textContent).toBe("");
        expect(container.querySelector("span[aria-hidden='true']")).not.toBeNull();
    });

    // রাউটার শেষ কখন পড়া হয়েছে তা দেখায় কি না যাচাই করি।
    it("Routers answer: says when they were last read", () => {
        const { container } = render(<HotspotSessionReadingText zones={[ZONE]} isLoading={false} />);

        expect(container.textContent).toContain("hotspot.session.reading.read:");
    });

    // কোনো জোন একবারও পড়া না হলে তা জানায় কি না যাচাই করি।
    it("A zone never read: says the routers were not read yet", () => {
        render(<HotspotSessionReadingText zones={[{ ...ZONE, router_read_at: null }]} isLoading={false} />);

        expect(screen.getByText("hotspot.session.reading.never")).toBeInTheDocument();
    });

    // রাউটার সাড়া না দিলে কয়টি জোন ও কারণ দেখায় কি না যাচাই করি।
    it("A router does not answer: counts the zones and names each with its reason", () => {
        const silent = { ...ZONE, id: "zone-bus", name: "Bus Stand", router_error: "The router \"Core\" cannot be reached." };

        render(<HotspotSessionReadingText zones={[ZONE, silent]} isLoading={false} />);

        expect(screen.getByText('hotspot.session.reading.no_answer:{"count":1}')).toBeInTheDocument();
        expect(screen.getByTestId("tooltip").textContent).toBe('Bus Stand: The router "Core" cannot be reached.');
    });

    // রিফ্রেশ বোতাম রাউটার পড়ার অনুরোধ পাঠায় ও ফলাফল জানায় কি না যাচাই করি।
    it("Read the routers now: asks the API, refreshes the list, and names the routers that did not answer", async () => {
        render(<HotspotSessionRefresh />);
        await userEvent.click(screen.getByRole("button", { name: "hotspot.session.reading.refresh" }));

        const options = mutation.options[0];
        expect(mutation.mutate).toHaveBeenCalledTimes(1);
        expect(options).toMatchObject({ url: "/hotspot-sessions/refresh", invalidateKeys: "hotspot-sessions" });

        options.onSuccess?.({ data: { routers_behind: [] } });
        expect(toasts.success).toHaveBeenCalledWith("hotspot.session.reading.refresh_done");

        options.onSuccess?.({ data: { routers_behind: [{ network: "Mirpur Core", message: "cannot be reached" }] } });
        expect(toasts.warning).toHaveBeenCalledWith('hotspot.session.reading.refresh_warning:{"routers":"Mirpur Core"}');
    });
});

describe("hotspot zone router state", () => {
    const zone = {
        id: "zone-city",
        name: "City Hostel",
        state: "running",
        setup_error: null,
        router_read_at: "2026-12-22T10:00:00.000000Z",
        router_error: null,
    } as unknown as HotspotZoneRow;

    // চালু জোনের রাউটার সাড়া না দিলে জোন তালিকায় তা দেখায় কি না যাচাই করি।
    it("Running zone whose router does not answer: says so under the state, with the reason", () => {
        renderCell(HotspotZoneColumns, "state", { ...zone, router_error: "The router \"Core\" cannot be reached." });

        expect(screen.getByText("hotspot.zone.router_no_answer")).toBeInTheDocument();
        expect(screen.getByTestId("tooltip").textContent).toBe('The router "Core" cannot be reached.');
    });

    // রাউটার সাড়া দিলে বা জোন সেটআপ না হলে সতর্কবার্তা থাকে না কি না যাচাই করি।
    it("Router answers, or the zone is not set up: shows no router warning", () => {
        const fine = renderCell(HotspotZoneColumns, "state", zone);
        expect(screen.queryByText("hotspot.zone.router_no_answer")).toBeNull();
        fine.unmount();

        renderCell(HotspotZoneColumns, "state", { ...zone, state: "not_set_up", router_error: "old" });
        expect(screen.queryByText("hotspot.zone.router_no_answer")).toBeNull();
    });
});
