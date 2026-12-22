import type { ReactElement, ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CellContext } from "@tanstack/react-table";
import type { TFunction } from "i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DropdownFieldConfig } from "@/components/form-builder/types";
import { HotspotSaleColumns, hotspotSaleSummaryColumns, type HotspotSaleRow } from "@/components/hotspot-sales/hotspot-sale-column";
import HotspotSaleFilterSchema from "@/components/hotspot-sales/hotspot-sale-filter-schema";
import HotspotSaleInHandStrip from "@/components/hotspot-sales/hotspot-sale-in-hand";
import { HotspotSellFormSchema, type HotspotSaleInHand, type HotspotSaleSummaryRow } from "@/components/hotspot-sales/hotspot-sale-type";
import HotspotVoucherSellForm, { HotspotSellFormFieldSchema } from "@/components/hotspot-sales/hotspot-voucher-sell-form";

type MutationOptions = { url: string; invalidateKeys?: string; successMessage?: string };
type DialogProps = { children?: ReactNode; trigger?: ReactNode; title?: string; titleValues?: Record<string, unknown>; onConfirm?: () => void | Promise<void> };
type FormProps = { api?: string; queryKey?: string; onSuccess?: (response: Record<string, unknown>) => void };

const api = vi.hoisted(() => ({ answers: {} as Record<string, unknown> }));
const mutation = vi.hoisted(() => ({ options: [] as MutationOptions[], mutateAsync: vi.fn() }));
const permissions = vi.hoisted(() => ({ denied: [] as string[] }));
const dialogs = vi.hoisted(() => ({ last: [] as DialogProps[] }));
const forms = vi.hoisted(() => ({ last: null as FormProps | null }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) =>
            values && Object.keys(values).length > 0 ? `${key}:${JSON.stringify(values)}` : key,
        i18n: { language: "en" },
    }),
}));
const queries = vi.hoisted(() => ({ invalidated: [] as unknown[] }));
vi.mock("@tanstack/react-query", () => ({
    useQueryClient: () => ({ invalidateQueries: (filter: unknown) => queries.invalidated.push(filter) }),
}));
vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => !permissions.denied.includes(name) }),
}));
vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string }) => {
        const answer = api.answers[options.url];
        return { data: answer === undefined ? undefined : { data: answer }, isLoading: answer === undefined, isError: false };
    },
}));
vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: MutationOptions) => {
        mutation.options.push(options);
        return { mutate: vi.fn(), mutateAsync: mutation.mutateAsync, isPending: false };
    },
}));
vi.mock("@/components/my-dialog", () => ({
    MyDialog: (props: DialogProps) => {
        dialogs.last.push(props);
        return (
            <div>
                {props.trigger}
                {props.onConfirm && (
                    <button type="button" onClick={() => void props.onConfirm?.()}>
                        confirm
                    </button>
                )}
                {props.children}
            </div>
        );
    },
}));
vi.mock("@/components/form-builder/form-builder", () => ({
    default: (props: FormProps) => {
        forms.last = props;
        return null;
    },
}));

const t = ((key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key)) as unknown as TFunction;

const SUMMARY: HotspotSaleSummaryRow = {
    key: "1",
    label: "Green View",
    owner: "Hasan Net",
    vouchers: 12,
    hand: 140,
    online: 0,
    amount: 140,
    company_income: 98,
    owner_profit: 42,
};

const SALE: HotspotSaleRow = {
    id: "voucher-uuid",
    code: "CH-482135",
    status: "in_use",
    channel: "card",
    price: 20,
    validity_value: 1,
    validity_unit: "days",
    on_router: true,
    zone: { id: "zone-city", name: "City Hostel" },
    package: { id: "package-day", name: "1 day" },
    batch: { id: "batch-uuid", number: 3 },
    reseller: null,
    manageable: true,
    sold_at: "2026-12-22T08:00:00.000000Z",
    booked: false,
};

function renderCell<Row>(columns: Array<{ id?: string; accessorKey?: unknown; cell?: unknown }>, columnId: string, row: Row) {
    const column = columns.find((item) => (item.accessorKey ?? item.id) === columnId);
    if (!column || typeof column.cell !== "function") throw new Error(`missing column ${columnId}`);

    return render(column.cell({ row: { original: row } } as unknown as CellContext<Row, unknown>) as ReactElement);
}

beforeEach(() => {
    api.answers = {};
    mutation.options = [];
    mutation.mutateAsync.mockReset();
    permissions.denied = [];
    dialogs.last = [];
    forms.last = null;
    queries.invalidated = [];
});

describe("hotspot sales summary", () => {
    // সারাংশের প্রথম কলামের নাম বেছে নেওয়া ভিউ অনুযায়ী হয় কি না যাচাই করি।
    it.each(["zone", "package", "day"] as const)("Summary by %s: has the same seven columns", (view) => {
        expect(hotspotSaleSummaryColumns(view).map((column) => column.id)).toEqual(["label", "vouchers", "hand", "online", "amount", "company_income", "owner_profit"]);
    });

    // জোনের সারাংশে রিসেলারের নাম, আর কোম্পানির জোনে "কোম্পানি" দেখায় কি না যাচাই করি।
    it("Zone line: names the owner under a reseller's zone, and the company under its own", () => {
        const owned = renderCell(hotspotSaleSummaryColumns("zone"), "label", SUMMARY);
        expect(screen.getByText("Green View")).toBeInTheDocument();
        expect(screen.getByText("Hasan Net")).toBeInTheDocument();
        owned.unmount();

        renderCell(hotspotSaleSummaryColumns("zone"), "label", { ...SUMMARY, owner: null });
        expect(screen.getByText("hotspot.zone.owner.company")).toBeInTheDocument();
    });

    // দিনের সারাংশে তারিখ দেখায় ও মালিকের লাইন থাকে না কি না যাচাই করি।
    it("Day line: shows the day as a date, with no owner line", () => {
        const { container } = renderCell(hotspotSaleSummaryColumns("day"), "label", { ...SUMMARY, label: "2026-12-22", owner: null });

        expect(container.textContent).toBe("22 Dec 2026");
    });

    // টাকার কলামে ৳ সহ পরিমাণ দেখায় কি না যাচাই করি।
    it("Money columns: show taka amounts", () => {
        renderCell(hotspotSaleSummaryColumns("zone"), "company_income", SUMMARY);

        expect(screen.getByText('hotspot.voucher.card.price:{"price":"98"}')).toBeInTheDocument();
    });
});

describe("hotspot sales list", () => {
    // ফিল্টারে তারিখ, খোঁজ, জোন ও বিক্রির ধরন আছে কি না যাচাই করি।
    it("Filter: by sale date, code or phone, zone, and how it was sold", () => {
        const fields = HotspotSaleFilterSchema();
        const channel = fields.find((item) => item.name === "channel") as DropdownFieldConfig;

        expect(fields.map((item) => [item.name, item.type])).toEqual([
            ["sold_date", "dateRange"],
            ["search", "text"],
            ["zone_id", "dropdown"],
            ["channel", "dropdown"],
        ]);
        expect(channel.options?.map((option) => option.value)).toEqual(["card", "online", "staff"]);
    });

    // বিক্রির টাকা কোথায় আছে তা তিন অবস্থায় ঠিক দেখায় কি না যাচাই করি।
    it.each([
        [{ booked: true, reseller: null }, "hotspot.sale.money.booked"],
        [{ booked: false, reseller: null }, "hotspot.sale.money.in_hand"],
        [{ booked: false, reseller: { id: 9, name: "Hasan Net" } }, "hotspot.sale.money.wallet"],
    ])("Money of a sale %j: shows %s", (overrides, label) => {
        renderCell(HotspotSaleColumns, "money", { ...SALE, ...overrides });

        expect(screen.getByText(label)).toBeInTheDocument();
    });

    // বিক্রির ধরন ও ব্যাচ নম্বর, আর রিসেলারের নাম দেখায় কি না যাচাই করি।
    it("Sold by: names the batch of a card, and the owner of a reseller's zone", () => {
        renderCell(HotspotSaleColumns, "sold_by", { ...SALE, reseller: { id: 9, name: "Hasan Net" } });

        expect(screen.getByText('hotspot.voucher.channel.card_batch:{"number":3}')).toBeInTheDocument();
        expect(screen.getByText("Hasan Net")).toBeInTheDocument();
    });
});

describe("hotspot card money in hand", () => {
    const holders: HotspotSaleInHand[] = [
        { holder: { id: 7, name: "Karim" }, vouchers: 2, amount: 40, mine: false },
        { holder: { id: 3, name: "Rafiq" }, vouchers: 3, amount: 60, mine: true },
    ];

    // উত্তর আসার আগে ও কিছু না থাকলে লাইনের জায়গা ধরে রাখা হয় কি না যাচাই করি।
    it("Loading, or nothing in hand: keeps the line's place and shows no text", () => {
        const loading = render(<HotspotSaleInHandStrip />);
        expect(loading.container.textContent).toBe("");
        expect(loading.container.querySelector("[aria-hidden='true']")).not.toBeNull();
        loading.unmount();

        api.answers["hotspot-sales/in-hand"] = [];
        const empty = render(<HotspotSaleInHandStrip />);
        expect(empty.container.textContent).toBe("");
    });

    // প্রত্যেক ধারকের হাতে কত টাকা আছে ও মোট কত তা দেখায় কি না যাচাই করি।
    it("Money in hand: shows the total and each holder's part", () => {
        api.answers["hotspot-sales/in-hand"] = holders;

        render(<HotspotSaleInHandStrip />);

        expect(screen.getByText('hotspot.sale.in_hand.title:{"amount":"100"}')).toBeInTheDocument();
        expect(screen.getByText('hotspot.sale.in_hand.holder:{"name":"Karim","amount":"40","count":2}')).toBeInTheDocument();
        expect(screen.getByText('hotspot.sale.in_hand.holder:{"name":"Rafiq","amount":"60","count":3}')).toBeInTheDocument();
    });

    // নিজের টাকা জমা দেওয়ার বোতাম নিশ্চিত করলে API-কে অনুরোধ পাঠায় কি না যাচাই করি।
    it("Record my money: asks to confirm the caller's own amount, then records it", async () => {
        api.answers["hotspot-sales/in-hand"] = holders;

        render(<HotspotSaleInHandStrip />);

        expect(screen.getByRole("button", { name: 'hotspot.sale.in_hand.record_mine:{"amount":"60"}' })).toBeInTheDocument();
        expect(dialogs.last[0]).toMatchObject({ title: "hotspot.sale.in_hand.confirm_title", titleValues: { amount: "60", count: 3 } });
        await userEvent.click(screen.getByRole("button", { name: "confirm" }));
        expect(mutation.mutateAsync).toHaveBeenCalledTimes(1);
        expect(mutation.options[0]).toMatchObject({ url: "/hotspot-sales/record", invalidateKeys: "hotspot-sales" });
    });

    // নিজের হাতে টাকা না থাকলে বা অনুমতি না থাকলে বোতাম থাকে না কি না যাচাই করি।
    it("Nothing of one's own in hand, or no permission: shows no record button", () => {
        api.answers["hotspot-sales/in-hand"] = [holders[0]];
        const others = render(<HotspotSaleInHandStrip />);
        expect(screen.queryByRole("button")).toBeNull();
        others.unmount();

        api.answers["hotspot-sales/in-hand"] = holders;
        permissions.denied = ["hotspot-sales.record"];
        render(<HotspotSaleInHandStrip />);
        expect(screen.queryByRole("button")).toBeNull();
    });
});

describe("sell one hotspot voucher", () => {
    // বিক্রির ফর্মে জোন ও প্যাকেজ বাধ্যতামূলক, ফোন ঐচ্ছিক কি না যাচাই করি।
    it("Form rules: a zone and a package are required, the phone is not", () => {
        const errors = HotspotSellFormSchema.safeParse({});
        expect(errors.success ? [] : Object.keys(errors.error.flatten().fieldErrors).sort()).toEqual(["package_id", "zone_id"]);
        expect(HotspotSellFormSchema.safeParse({ zone_id: "zone-city", package_id: "package-day" }).success).toBe(true);
    });

    // প্যাকেজের তালিকা বেছে নেওয়া জোন থেকে আসে কি না যাচাই করি।
    it("Form fields: the packages come from the chosen zone, each with its price", () => {
        const fields = HotspotSellFormFieldSchema(t);
        const pack = fields.find((item) => item.name === "package_id") as DropdownFieldConfig;

        expect(fields.map((item) => item.name)).toEqual(["zone_id", "package_id", "phone"]);
        expect(pack.dependsOn?.buildApi("zone-city")).toBe("/hotspot-vouchers/zones/zone-city/packages");
        expect(pack.valueMapping?.formatLabel?.({ name: "1 day", price: 20 })).toBe('hotspot.voucher.batch.package.option:{"name":"1 day","price":20}');
    });

    // বিক্রির পর কোডটি বড় করে দেখায় কি না যাচাই করি।
    it("After the sale: shows the code to hand over, with what was sold", async () => {
        render(<HotspotVoucherSellForm />);
        expect(forms.last).toMatchObject({ api: "/hotspot-vouchers/sell", queryKey: "hotspot-vouchers" });
        expect(screen.queryByTestId("sold-code")).toBeNull();

        forms.last?.onSuccess?.({ code: "CH-482135", price: 20, zone: { name: "City Hostel" }, package: { name: "1 day" } });

        expect(await screen.findByTestId("sold-code")).toHaveTextContent("CH-482135");
        // The Sales page shows the new sale without a reload.
        expect(queries.invalidated).toEqual([{ queryKey: ["hotspot-sales"] }]);
        expect(screen.getByText('hotspot.sale.sell.sold_for:{"package":"1 day","zone":"City Hostel","price":20}')).toBeInTheDocument();
    });
});
