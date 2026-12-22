import type { ReactElement, ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CellContext } from "@tanstack/react-table";
import type { TFunction } from "i18next";
import { FormProvider, useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DropdownFieldConfig, FieldConfig } from "@/components/form-builder/types";
import { HotspotVoucherBatchColumns } from "@/components/hotspot-vouchers/hotspot-voucher-batch-column";
import HotspotVoucherBatchFormFieldSchema from "@/components/hotspot-vouchers/hotspot-voucher-batch-form-schema";
import HotspotVoucherBatchSummary from "@/components/hotspot-vouchers/hotspot-voucher-batch-summary";
import { HotspotVoucherColumns } from "@/components/hotspot-vouchers/hotspot-voucher-column";
import HotspotVoucherPrintDialog from "@/components/hotspot-vouchers/hotspot-voucher-print-dialog";
import {
    HotspotVoucherBatchFormSchema,
    type HotspotCardPackage,
    type HotspotVoucherBatchRow,
    type HotspotVoucherRow,
} from "@/components/hotspot-vouchers/hotspot-voucher-type";

const api = vi.hoisted(() => ({
    /** What each URL answers; a URL that is not here is still loading. */
    answers: {} as Record<string, unknown>,
    queries: [] as Array<{ url: string; enabled?: boolean }>,
}));
const rowActions = vi.hoisted(() => ({ last: [] as Array<{ key: string; visible?: boolean; permitted?: boolean }> }));
const printed = vi.hoisted(() => ({ calls: [] as Array<{ text: string; title?: string }> }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) =>
            values && Object.keys(values).length > 0 ? `${key}:${JSON.stringify(values)}` : key,
        i18n: { language: "en" },
    }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: () => true }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string; enabled?: boolean }) => {
        api.queries.push(options);
        const answer = options.enabled === false ? undefined : api.answers[options.url];
        return { data: answer === undefined ? undefined : { data: answer }, isLoading: answer === undefined, isError: false };
    },
}));

vi.mock("@/hooks/use-api-mutation", () => ({ default: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) }));
vi.mock("react-toastify", () => ({ toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn() } }));

// The row actions reach the API client; only what they are told is under test.
vi.mock("@/components/data-table/row-actions/row-actions", () => ({
    RowActions: ({ actions }: { actions: Array<{ key: string; visible?: boolean; permitted?: boolean }> }) => {
        rowActions.last = actions;
        return null;
    },
}));

vi.mock("@/components/my-dialog", () => ({
    MyDialog: ({ children, headerAction }: { children?: ReactNode; headerAction?: ReactNode }) => (
        <div>
            {headerAction}
            {children}
        </div>
    ),
}));

vi.mock("@/lib/print-element", () => ({
    printElement: (element: HTMLElement, title?: string) => printed.calls.push({ text: element.textContent ?? "", title }),
}));

const t = ((key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key)) as unknown as TFunction;

const DAY: HotspotCardPackage = {
    id: "package-day",
    name: "1 day",
    download_mbps: 5,
    validity_value: 1,
    validity_unit: "days",
    data_limit_gb: null,
    devices: 1,
    price: 20,
    reseller_price: 14,
};

const VOUCHER: HotspotVoucherRow = {
    id: "voucher-uuid",
    code: "CH-482135",
    status: "unused",
    channel: "card",
    price: 20,
    validity_value: 1,
    validity_unit: "days",
    on_router: true,
    zone: { id: "zone-city", name: "City Hostel" },
    package: { id: "package-day", name: "1 day" },
    batch: { id: "batch-uuid", number: 12 },
    reseller: null,
    manageable: true,
};

const BATCH: HotspotVoucherBatchRow = {
    id: "batch-uuid",
    number: 12,
    quantity: 3,
    price: 20,
    reseller_price: 14,
    total: 60,
    wallet_charge: 0,
    unused: 2,
    not_on_router: 0,
    zone: { id: "zone-city", name: "City Hostel", wifi_name: "City Hostel WiFi", help_phone: "01700000000" },
    package: DAY,
    holder: { id: 7, name: "Rafiq" },
    reseller: null,
    manageable: true,
    vouchers: [
        { id: "v1", code: "CH-000001", status: "unused", on_router: true },
        { id: "v2", code: "CH-000002", status: "in_use", on_router: true },
        { id: "v3", code: "CH-000003", status: "unused", on_router: true },
    ],
};

const field = (fields: FieldConfig[], name: string): FieldConfig => {
    const match = fields.find((item) => item.name === name);
    if (!match) throw new Error(`missing field ${name}`);
    return match;
};

const errorsOf = (values: Record<string, unknown>) => {
    const result = HotspotVoucherBatchFormSchema.safeParse(values);
    return result.success ? {} : result.error.flatten().fieldErrors;
};

/** Draws one cell of a list for this row. */
function renderCell<Row>(columns: Array<{ id?: string; accessorKey?: unknown; cell?: unknown }>, columnId: string, row: Row) {
    const column = columns.find((item) => (item.accessorKey ?? item.id) === columnId);
    if (!column || typeof column.cell !== "function") throw new Error(`missing column ${columnId}`);

    return render(column.cell({ row: { original: row } } as unknown as CellContext<Row, unknown>) as ReactElement);
}

/** The summary box inside a form that holds these values, as it sits in the "Make vouchers" form. */
function renderSummary(values: Record<string, unknown>) {
    const Form = ({ children }: { children: ReactNode }) => {
        const form = useForm({ defaultValues: values });
        return <FormProvider {...form}>{children}</FormProvider>;
    };

    return render(<Form><HotspotVoucherBatchSummary /></Form>);
}

beforeEach(() => {
    api.answers = {};
    api.queries = [];
    rowActions.last = [];
    printed.calls = [];
});

describe("make vouchers form rules", () => {
    // জোন, প্যাকেজ ও সংখ্যা ছাড়া ব্যাচ তৈরি হয় না, আর কোডের ধরন ডিফল্ট মান পায় কি না যাচাই করি।
    it("Make vouchers: requires a zone, a package and how many, and uses the easy codes by default", () => {
        expect(Object.keys(errorsOf({})).sort()).toEqual(["package_id", "quantity", "zone_id"]);
        expect(HotspotVoucherBatchFormSchema.parse({ zone_id: "zone-city", package_id: "package-day", quantity: "50" })).toEqual({
            zone_id: "zone-city",
            package_id: "package-day",
            quantity: 50,
            code_style: "digits",
        });
    });

    // সংখ্যা ১ থেকে ৫০০ এর বাইরে বা ভগ্নাংশ হলে ফর্ম ভুল দেখায় কি না যাচাই করি।
    it.each(["0", "501", "2.5", ""])("How many %s: shows the 1 to 500 message", (quantity) => {
        expect(errorsOf({ zone_id: "zone-city", package_id: "package-day", quantity }).quantity)
            .toEqual(["hotspot.voucher.batch.quantity.errors.range"]);
    });
});

describe("make vouchers form fields", () => {
    // প্যাকেজের তালিকা বাছাই করা জোন থেকে আসে এবং প্রতিটি প্যাকেজের সাথে দাম দেখায় কি না যাচাই করি।
    it("Package list: loads the packages of the chosen zone and shows each with its price", () => {
        const packageField = field(HotspotVoucherBatchFormFieldSchema(t, false), "package_id") as DropdownFieldConfig;

        expect(packageField.dependsOn?.field).toBe("zone_id");
        expect(packageField.dependsOn?.buildApi("zone-city")).toBe("/hotspot-vouchers/zones/zone-city/packages");
        expect(packageField.valueMapping?.formatLabel?.({ name: "1 day", price: 20 }))
            .toBe('hotspot.voucher.batch.package.option:{"name":"1 day","price":20}');
        expect((field(HotspotVoucherBatchFormFieldSchema(t, false), "zone_id") as DropdownFieldConfig).api).toBe("/hotspot-vouchers/zones");
    });

    // কোম্পানির স্টাফ কার্ড কার কাছে থাকবে তা বাছাই করতে পারে, রিসেলারের স্টাফ পারে না কি না যাচাই করি।
    it("Who holds the cards: offered to the company's staff, not to a reseller's staff", () => {
        expect(field(HotspotVoucherBatchFormFieldSchema(t, false), "holder_id").permission).toBe(true);
        expect((field(HotspotVoucherBatchFormFieldSchema(t, false), "holder_id") as DropdownFieldConfig).api).toBe("/hotspot-vouchers/holders");
        expect(field(HotspotVoucherBatchFormFieldSchema(t, true), "holder_id").permission).toBe(false);
    });
});

describe("make vouchers summary", () => {
    // কোম্পানির জোনে সংগ্রহের মোট টাকা দেখায় এবং ওয়ালেট থেকে কিছু কাটা হবে না বলে জানায় কি না যাচাই করি।
    it("Company zone: shows what there is to collect and that nothing is charged", () => {
        api.answers["hotspot-vouchers/zones"] = [{ id: "zone-city", name: "City Hostel", charges_wallet: false }];
        api.answers["hotspot-vouchers/zones/zone-city/packages"] = [DAY];

        renderSummary({ zone_id: "zone-city", package_id: "package-day", quantity: 50 });

        expect(screen.getByText('hotspot.voucher.batch.summary.total:{"count":50,"price":"20","total":"1,000"}')).toBeInTheDocument();
        expect(screen.getByText("hotspot.voucher.batch.summary.company")).toBeInTheDocument();
    });

    // রিসেলারের জোনে ওয়ালেট থেকে কত টাকা কাটা হবে তা রিসেলারের খরচ দিয়ে হিসাব করে দেখায় কি না যাচাই করি।
    it("Reseller's zone: shows what the wallet is charged, at the reseller's cost", () => {
        api.answers["hotspot-vouchers/zones"] = [{ id: "zone-green", name: "Green View", charges_wallet: true }];
        api.answers["hotspot-vouchers/zones/zone-green/packages"] = [DAY];

        renderSummary({ zone_id: "zone-green", package_id: "package-day", quantity: 10 });

        expect(screen.getByText('hotspot.voucher.batch.summary.wallet:{"amount":"140"}')).toBeInTheDocument();
    });

    // জোন, প্যাকেজ বা সংখ্যা না থাকলে হিসাবের বদলে নির্দেশনা দেখায় এবং প্যাকেজের তালিকা চায় না কি না যাচাই করি।
    it("Nothing chosen yet: shows the hint and does not ask for packages", () => {
        api.answers["hotspot-vouchers/zones"] = [{ id: "zone-city", name: "City Hostel", charges_wallet: false }];

        renderSummary({ zone_id: null, package_id: null, quantity: 50 });

        expect(screen.getByText("hotspot.voucher.batch.summary.empty")).toBeInTheDocument();
        expect(api.queries.find((query) => query.url.endsWith("/packages"))?.enabled).toBe(false);
    });
});

describe("voucher list cells", () => {
    // অব্যবহৃত ভাউচার রাউটারে না থাকলে কোডের নিচে সতর্কতা দেখায়, থাকলে দেখায় না কি না যাচাই করি।
    it("Code: warns under an unused code that the router does not know", () => {
        renderCell(HotspotVoucherColumns, "code", VOUCHER);
        expect(screen.getByText("CH-482135")).toBeInTheDocument();
        expect(screen.queryByText("hotspot.voucher.not_on_router")).not.toBeInTheDocument();

        renderCell(HotspotVoucherColumns, "code", { ...VOUCHER, code: "CH-000009", on_router: false });
        expect(screen.getByText("hotspot.voucher.not_on_router")).toBeInTheDocument();
    });

    // বিক্রেতা কলামে ব্যাচ নম্বর, রিসেলারের নাম, অথবা অনলাইন বিক্রির ফোন নম্বর ঠিকভাবে দেখায় কি না যাচাই করি।
    it("Sold by: shows the batch of a card, the reseller of the zone, and the phone of an online sale", () => {
        renderCell(HotspotVoucherColumns, "sold_by", { ...VOUCHER, reseller: { id: 4, name: "Hasan Net" } });
        expect(screen.getByText('hotspot.voucher.channel.card_batch:{"number":12}')).toBeInTheDocument();
        expect(screen.getByText("Hasan Net")).toBeInTheDocument();

        renderCell(HotspotVoucherColumns, "sold_by", { ...VOUCHER, batch: null, channel: "online", phone: "01711000111" });
        expect(screen.getByText("hotspot.voucher.channel.online")).toBeInTheDocument();
        expect(screen.getByText("01711000111")).toBeInTheDocument();
    });

    // প্রথম লগইন ও শেষ হওয়ার সময় না থাকলে "এখনো হয়নি" ও "শুরু হয়নি" দেখায় কি না যাচাই করি।
    it("First login and end: say so while the voucher has not started", () => {
        renderCell(HotspotVoucherColumns, "first_login", VOUCHER);
        expect(screen.getByText("hotspot.voucher.not_yet")).toBeInTheDocument();

        renderCell(HotspotVoucherColumns, "ends", VOUCHER);
        expect(screen.getByText("hotspot.voucher.not_started")).toBeInTheDocument();
    });

    // বাতিল করার বোতাম শুধু অব্যবহৃত এবং নিজের জোনের ভাউচারে দেখায় কি না যাচাই করি।
    it.each([
        [{}, true],
        [{ status: "in_use" as const }, false],
        [{ status: "cancelled" as const }, false],
        [{ manageable: false }, false],
    ])("Cancel action for %o: shown %s", (overrides, shown) => {
        renderCell(HotspotVoucherColumns, "actions", { ...VOUCHER, ...overrides });

        expect(rowActions.last.find((action) => action.key === "cancel")?.visible).toBe(shown);
    });
});

describe("voucher batch list cells", () => {
    // ব্যাচে কয়টি কার্ড অব্যবহৃত আছে এবং কয়টি রাউটারে যায়নি তা দেখায় কি না যাচাই করি।
    it("Unused: shows how many cards are left, and how many the router does not know", () => {
        renderCell(HotspotVoucherBatchColumns, "left", { ...BATCH, not_on_router: 2 });

        expect(screen.getByText('hotspot.voucher.batch.left:{"unused":2,"quantity":3}')).toBeInTheDocument();
        expect(screen.getByText('hotspot.voucher.batch.not_on_router:{"count":2}')).toBeInTheDocument();
    });

    // "রাউটারে পাঠান" শুধু তখনই দেখায় যখন কিছু ভাউচার রাউটারে নেই এবং জোনটি নিজের; প্রিন্ট দেখায় যখন অব্যবহৃত কার্ড আছে কি না যাচাই করি।
    it.each([
        [{ not_on_router: 2 }, true, true],
        [{ not_on_router: 0 }, false, true],
        [{ not_on_router: 2, manageable: false }, false, true],
        [{ unused: 0 }, false, false],
    ])("Batch actions for %o: send to the router %s, print %s", (overrides, canPush, canPrint) => {
        renderCell(HotspotVoucherBatchColumns, "actions", { ...BATCH, ...overrides });

        expect(rowActions.last.find((action) => action.key === "push")?.visible).toBe(canPush);
        expect(rowActions.last.find((action) => action.key === "print")?.visible).toBe(canPrint);
    });

    // কার্ড যার কাছে আছে কলামে কোম্পানির জোনে স্টাফের নাম এবং রিসেলারের জোনে রিসেলারের নাম দেখায় কি না যাচাই করি।
    it("Held by: the staff member in a company zone, the reseller in a reseller's zone", () => {
        renderCell(HotspotVoucherBatchColumns, "holder", BATCH);
        expect(screen.getByText("Rafiq")).toBeInTheDocument();

        renderCell(HotspotVoucherBatchColumns, "holder", { ...BATCH, holder: null, reseller: { id: 4, name: "Hasan Net" } });
        expect(screen.getByText("Hasan Net")).toBeInTheDocument();
    });
});

describe("print cards", () => {
    // প্রিন্টের কার্ডে শুধু অব্যবহৃত কোড থাকে, আর প্রতিটি কার্ডে ওয়াই-ফাই নাম, দাম, প্যাকেজ ও সাহায্যের নম্বর থাকে কি না যাচাই করি।
    it("Cards: only the unused codes, each with the Wi-Fi name, price, package and help number", () => {
        api.answers["hotspot-voucher-batches/batch-uuid"] = BATCH;

        render(<HotspotVoucherPrintDialog batchId="batch-uuid" open onOpenChange={() => undefined} />);

        expect(screen.getByText("CH-000001")).toBeInTheDocument();
        expect(screen.getByText("CH-000003")).toBeInTheDocument();
        expect(screen.queryByText("CH-000002")).not.toBeInTheDocument();
        expect(screen.getAllByText("City Hostel WiFi")).toHaveLength(2);
        expect(screen.getAllByText('hotspot.voucher.card.price:{"price":"20"}')).toHaveLength(2);
        expect(screen.getAllByText('hotspot.voucher.card.help:{"phone":"01700000000"}')).toHaveLength(2);
        expect(screen.getAllByText(
            'hotspot.package.validity.days:{"count":1}, hotspot.package.speed.mbps:{"speed":5}, hotspot.voucher.card.devices:{"count":1}',
        )).toHaveLength(2);
        expect(screen.getByText(/hotspot\.voucher\.card\.used_left_out:\{"count":1\}/)).toBeInTheDocument();
    });

    // প্রিন্ট বোতাম চাপলে শুধু কার্ডের অংশটি ব্যাচের শিরোনামসহ প্রিন্টে যায় কি না যাচাই করি।
    it("Print: sends the cards, and nothing else, to the printer under the batch's heading", async () => {
        api.answers["hotspot-voucher-batches/batch-uuid"] = BATCH;
        render(<HotspotVoucherPrintDialog batchId="batch-uuid" open onOpenChange={() => undefined} />);

        await userEvent.setup().click(screen.getByRole("button", { name: "hotspot.voucher.card.print" }));

        expect(printed.calls).toHaveLength(1);
        expect(printed.calls[0].title).toBe('hotspot.voucher.card.heading:{"zone":"City Hostel","number":12}');
        expect(printed.calls[0].text).toContain("CH-000001");
        expect(printed.calls[0].text).not.toContain("hotspot.voucher.card.summary");
    });

    // ব্যাচে কোনো অব্যবহৃত কার্ড না থাকলে প্রিন্ট বোতাম বন্ধ থাকে কি না যাচাই করি।
    it("No unused card left: the print button is off", () => {
        api.answers["hotspot-voucher-batches/batch-uuid"] = { ...BATCH, vouchers: [{ id: "v2", code: "CH-000002", status: "finished", on_router: false }] };

        render(<HotspotVoucherPrintDialog batchId="batch-uuid" open onOpenChange={() => undefined} />);

        expect(screen.getByRole("button", { name: "hotspot.voucher.card.print" })).toBeDisabled();
    });
});
