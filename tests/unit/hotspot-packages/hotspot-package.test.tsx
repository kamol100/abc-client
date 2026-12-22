import type { ReactElement } from "react";
import { render, screen } from "@testing-library/react";
import type { CellContext } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { HotspotPackageColumns } from "@/components/hotspot-packages/hotspot-package-column";
import HotspotPackageFilterSchema from "@/components/hotspot-packages/hotspot-package-filter-schema";
import HotspotPackageFormFieldSchema from "@/components/hotspot-packages/hotspot-package-form-schema";
import { HotspotPackageFormSchema, type HotspotPackageRow } from "@/components/hotspot-packages/hotspot-package-type";
import type { DropdownFieldConfig, FieldConfig } from "@/components/form-builder/types";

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

// The row actions reach the API client; the cells under test do not need them.
vi.mock("@/components/data-table/row-actions/row-actions", () => ({ RowActions: () => null }));
vi.mock("@/components/data-table/row-actions/delete-row-action", () => ({ deleteRowAction: () => ({ key: "delete" }) }));
vi.mock("@/components/hotspot-packages/hotspot-package-form", () => ({ default: () => null }));

const VALID_PACKAGE = {
    name: "1 day",
    download_mbps: "5",
    upload_mbps: "2",
    validity_value: "1",
    validity_unit: "days",
    data_limit_gb: "",
    devices: "1",
    price: "20",
    reseller_price: "14",
};

const ROW: HotspotPackageRow = {
    id: "package-uuid",
    name: "1 day",
    download_mbps: 5,
    upload_mbps: 2,
    validity_minutes: 1440,
    validity_value: 1,
    validity_unit: "days",
    data_limit_gb: null,
    devices: 1,
    price: 20,
    reseller_price: 14,
    all_zones: true,
    zones: [],
    status: true,
};

const errorsOf = (values: Record<string, unknown>) => {
    const result = HotspotPackageFormSchema.safeParse(values);
    return result.success ? {} : result.error.flatten().fieldErrors;
};

const field = (fields: FieldConfig[], name: string): FieldConfig => {
    const match = fields.find((item) => item.name === name);
    if (!match) throw new Error(`missing field ${name}`);
    return match;
};

/** Draws one cell of the package list for this row. */
function renderCell(columnId: string, row: HotspotPackageRow) {
    const column = HotspotPackageColumns.find((item) => ("accessorKey" in item ? item.accessorKey : item.id) === columnId);
    if (!column || typeof column.cell !== "function") throw new Error(`missing column ${columnId}`);

    return render(column.cell({ row: { original: row } } as unknown as CellContext<HotspotPackageRow, unknown>) as ReactElement);
}

describe("hotspot package form rules", () => {
    // নতুন প্যাকেজে নাম, স্পিড, মেয়াদ, ডিভাইস ও দাম ছাড়া সেভ হয় না কি না যাচাই করি।
    it("New package: requires a name, both speeds, the time with its unit, and both prices", () => {
        expect(Object.keys(errorsOf({ devices: "1" })).sort()).toEqual([
            "download_mbps", "name", "price", "reseller_price", "upload_mbps", "validity_unit", "validity_value",
        ]);
    });

    // ফর্মের লেখা মানগুলো সংখ্যায় বদলায়, খালি ডেটা সীমা null হয় এবং সুইচগুলো ডিফল্ট মান পায় কি না যাচাই করি।
    it("New package: turns the typed values into numbers, an empty data limit into no limit, and fills the switch defaults", () => {
        expect(HotspotPackageFormSchema.parse(VALID_PACKAGE)).toEqual({
            name: "1 day",
            download_mbps: 5,
            upload_mbps: 2,
            validity_value: 1,
            validity_unit: "days",
            data_limit_gb: null,
            devices: 1,
            price: 20,
            reseller_price: 14,
            all_zones: true,
            status: true,
        });
        expect(HotspotPackageFormSchema.parse({ ...VALID_PACKAGE, data_limit_gb: "1.5" }).data_limit_gb).toBe(1.5);
    });

    // রিসেলারের খরচ দামের চেয়ে বেশি হলে ফর্ম ভুল দেখায় কি না যাচাই করি।
    it("Reseller's cost above the price: shows the message on the reseller's cost", () => {
        expect(errorsOf({ ...VALID_PACKAGE, reseller_price: "21" })).toEqual({
            reseller_price: ["hotspot.package.reseller_price.errors.above_price"],
        });
        expect(errorsOf({ ...VALID_PACKAGE, reseller_price: "20" })).toEqual({});
    });

    // মেয়াদ এক বছরের বেশি হলে, অথবা পূর্ণ সংখ্যা না হলে ফর্ম ভুল দেখায় কি না যাচাই করি।
    it.each([
        [{ validity_value: "366", validity_unit: "days" }, "hotspot.package.validity.errors.max"],
        [{ validity_value: "8761", validity_unit: "hours" }, "hotspot.package.validity.errors.max"],
        [{ validity_value: "1.5", validity_unit: "hours" }, "hotspot.package.validity.errors.whole"],
        [{ validity_value: "0", validity_unit: "minutes" }, "hotspot.package.validity.errors.required"],
    ])("Time %o: shows %s", (validity, message) => {
        expect(errorsOf({ ...VALID_PACKAGE, ...validity }).validity_value).toEqual([message]);
    });

    // সব জোনে বিক্রি বন্ধ করলে অন্তত একটি জোন বাছাই না করলে সেভ হয় না কি না যাচাই করি।
    it("Chosen zones: needs at least one zone, and none when the package is sold everywhere", () => {
        expect(errorsOf({ ...VALID_PACKAGE, all_zones: false, zone_ids: null })).toEqual({
            zone_ids: ["hotspot.package.zones.errors.required"],
        });
        expect(errorsOf({ ...VALID_PACKAGE, all_zones: false, zone_ids: [] }).zone_ids).toEqual(["hotspot.package.zones.errors.required"]);
        expect(errorsOf({ ...VALID_PACKAGE, all_zones: false, zone_ids: ["zone-uuid"] })).toEqual({});
        expect(errorsOf({ ...VALID_PACKAGE, all_zones: true, zone_ids: null })).toEqual({});
    });

    // ডিভাইসের সংখ্যা ১ থেকে ২০ এর বাইরে হলে ফর্ম ভুল দেখায় কি না যাচাই করি।
    it.each(["0", "21", "1.5"])("Devices %s: shows the 1 to 20 message", (devices) => {
        expect(errorsOf({ ...VALID_PACKAGE, devices }).devices).toEqual(["hotspot.package.devices.errors.range"]);
    });
});

describe("hotspot package form fields", () => {
    // জোনের তালিকা শুধু "সব জোনে বিক্রি" বন্ধ থাকলে দেখায় এবং হটস্পট জোনের ড্রপডাউন থেকে আসে কি না যাচাই করি।
    it("Zone list: shows only while the package is not sold in all zones, and loads the hotspot zones", () => {
        const zones = field(HotspotPackageFormFieldSchema(), "zone_ids") as DropdownFieldConfig;

        expect(zones.visibleWhen).toEqual({ field: "all_zones", equals: false });
        expect(zones.api).toBe("/dropdown-hotspot-zones");
        expect(zones.isMulti).toBe(true);
        expect(zones.valueKey).toBe("zones");
        expect(zones.valueMapping).toEqual({ idKey: "id", labelKey: "name" });
    });

    // মেয়াদের একক হিসেবে দিন, ঘণ্টা ও মিনিট বাছাই করা যায় কি না যাচাই করি।
    it("Time unit: offers days, hours and minutes", () => {
        const unit = field(HotspotPackageFormFieldSchema(), "validity_unit") as DropdownFieldConfig;

        expect(unit.options).toEqual([
            { value: "days", label: "hotspot.package.validity_unit.days" },
            { value: "hours", label: "hotspot.package.validity_unit.hours" },
            { value: "minutes", label: "hotspot.package.validity_unit.minutes" },
        ]);
    });

    // তালিকার ফিল্টারে খোঁজা, জোন ও অবস্থা দিয়ে বাছাই করা যায় কি না যাচাই করি।
    it("List filter: searches by name and narrows by zone and by status", () => {
        const filter = HotspotPackageFilterSchema();

        expect(filter.map((item) => item.name)).toEqual(["search", "zone_id", "status"]);
        expect((field(filter, "zone_id") as DropdownFieldConfig).api).toBe("/dropdown-hotspot-zones");
        expect((field(filter, "status") as DropdownFieldConfig).options?.map((option) => option.value)).toEqual(["1", "0"]);
    });
});

describe("hotspot package list cells", () => {
    // "যেখানে বিক্রি হয়" কলামে সব জোন, একটি জোনের নাম, জোনের সংখ্যা অথবা "কোনো জোন নেই" ঠিকভাবে দেখায় কি না যাচাই করি।
    it("Sold in: shows all zones, the one zone by name, the number of zones, or that there is no zone", () => {
        renderCell("zones", ROW);
        expect(screen.getByText("hotspot.package.zones.all")).toBeInTheDocument();

        renderCell("zones", { ...ROW, all_zones: false, zones: [{ id: "a", name: "City Hostel" }] });
        expect(screen.getByText("City Hostel")).toBeInTheDocument();

        renderCell("zones", { ...ROW, all_zones: false, zones: [{ id: "a", name: "City Hostel" }, { id: "b", name: "Bus Stand" }] });
        expect(screen.getByText('hotspot.package.zones.count:{"count":2}')).toHaveAttribute("title", "City Hostel, Bus Stand");

        renderCell("zones", { ...ROW, all_zones: false, zones: [] });
        expect(screen.getByText("hotspot.package.zones.none")).toBeInTheDocument();
    });

    // মেয়াদ তার একক সহ, ডেটা সীমা GB তে অথবা "সীমা নেই" হিসেবে দেখায় কি না যাচাই করি।
    it("Time and data: show the time in its unit, and the data limit in GB or as no limit", () => {
        renderCell("validity", { ...ROW, validity_value: 8, validity_unit: "hours" });
        expect(screen.getByText('hotspot.package.validity.hours:{"count":8}')).toBeInTheDocument();

        renderCell("data", ROW);
        expect(screen.getByText("hotspot.package.data_limit.none")).toBeInTheDocument();

        renderCell("data", { ...ROW, data_limit_gb: 20 });
        expect(screen.getByText('hotspot.package.data_limit.gb:{"amount":20}')).toBeInTheDocument();
    });

    // অবস্থা কলামে চালু প্যাকেজ "বিক্রি চালু" এবং বন্ধ প্যাকেজ "বন্ধ" দেখায় কি না যাচাই করি।
    it("Status: shows a package as on sale or off", () => {
        renderCell("status", ROW);
        expect(screen.getByText("hotspot.package.state.on_sale")).toBeInTheDocument();

        renderCell("status", { ...ROW, status: false });
        expect(screen.getByText("hotspot.package.state.off")).toBeInTheDocument();
    });
});
