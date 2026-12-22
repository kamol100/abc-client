import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { FormProvider, useForm } from "react-hook-form";
import type { TFunction } from "i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HotspotRouterCheck from "@/components/hotspot-zones/hotspot-router-check";
import HotspotZoneFormFieldSchema from "@/components/hotspot-zones/hotspot-zone-form-schema";
import {
    HotspotZoneEditSchema,
    HotspotZoneFormSchema,
    type RouterCheck,
} from "@/components/hotspot-zones/hotspot-zone-type";
import type { DropdownFieldConfig, FieldConfig } from "@/components/form-builder/types";

const api = vi.hoisted(() => ({
    result: {} as { data?: unknown; isLoading?: boolean; isFetching?: boolean; isError?: boolean },
    queries: [] as Array<{ url: string; params?: Record<string, unknown>; enabled?: boolean }>,
}));
/** Keys the fake translator knows; any other key counts as not translated. */
const translated = vi.hoisted(() => ({ missing: [] as string[] }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) =>
            values && Object.keys(values).length > 0 ? `${key}:${JSON.stringify(values)}` : key,
        i18n: { exists: (key: string) => !translated.missing.includes(key) },
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url: string; params?: Record<string, unknown>; enabled?: boolean }) => {
        api.queries.push(options);
        return api.result;
    },
}));

const t = ((key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key)) as unknown as TFunction;

const VALID_ZONE = {
    name: "City Hostel",
    network_id: "3",
    interface: "vlan-210",
    address_range: "10.30.0.0/22",
};

const READY: RouterCheck = {
    reachable: true,
    version: "7.16",
    interfaces: [],
    ready: true,
    checks: [
        { key: "reachable", level: "ok", message: "The router is reachable, RouterOS 7.16.", params: { version: "7.16" } },
        { key: "interface_free", level: "ok", message: "vlan-210 is free.", params: { interface: "vlan-210" } },
        { key: "dns_missing", level: "warning", message: "No DNS server is set on the router." },
    ],
};

/** The check panel inside a form that holds these values, as it sits in the zone form. */
function renderCheck(values: Record<string, unknown>, zoneId?: string) {
    const Form = ({ children }: { children: ReactNode }) => {
        const form = useForm({ defaultValues: values });
        return <FormProvider {...form}>{children}</FormProvider>;
    };

    return render(<Form><HotspotRouterCheck zoneId={zoneId} /></Form>);
}

const field = (fields: FieldConfig[], name: string): FieldConfig => {
    const match = fields.find((item) => item.name === name);
    if (!match) throw new Error(`missing field ${name}`);
    return match;
};

describe("hotspot zone form rules", () => {
    // নতুন জোনের ফর্মে নাম, রাউটার, ইন্টারফেস ও আইপি রেঞ্জ ছাড়া সেভ হয় না, আর সুইচগুলো ডিফল্ট মান পায় কি না যাচাই করি।
    it("New zone: requires a name, a router, an interface and an address range, and fills the switch defaults", () => {
        const empty = HotspotZoneFormSchema.safeParse({});
        const errors = empty.success ? {} : empty.error.flatten().fieldErrors;

        expect(Object.keys(errors).sort()).toEqual(["address_range", "interface", "name", "network_id"]);
        expect(HotspotZoneFormSchema.parse(VALID_ZONE)).toEqual({
            name: "City Hostel",
            network_id: 3,
            interface: "vlan-210",
            address_range: "10.30.0.0/22",
            online_sale: false,
            sms_code: true,
            status: true,
        });
    });

    // আইপি রেঞ্জ নেটওয়ার্ক/প্রিফিক্স আকারে না হলে ফর্ম নিজেই ভুল দেখায় কি না, প্রতিটি ভুল উদাহরণ দিয়ে যাচাই করি।
    it.each(["10.30.0.0", "10.30.0.0/", "ten/22", "10.30.0/22"])(
        "New zone address range %s: shows the format message",
        (range) => {
            const result = HotspotZoneFormSchema.safeParse({ ...VALID_ZONE, address_range: range });

            expect(result.success).toBe(false);
            expect(result.success ? [] : result.error.flatten().fieldErrors.address_range)
                .toEqual(["hotspot.zone.address_range.errors.format"]);
        },
    );

    // জোন সম্পাদনায় রাউটার, ইন্টারফেস ও রেঞ্জ পাঠানো হয় না, আর মালিক খালি করলে null যায় কি না যাচাই করি।
    it("Edit zone: leaves the router, interface and range out of the request and keeps a cleared owner as null", () => {
        expect(HotspotZoneEditSchema.parse({ ...VALID_ZONE, owner_reseller_id: null, status: false })).toEqual({
            name: "City Hostel",
            owner_reseller_id: null,
            online_sale: false,
            sms_code: true,
            status: false,
        });
    });
});

describe("hotspot zone form fields", () => {
    // নতুন জোনে ইন্টারফেসের তালিকা বাছাই করা রাউটার থেকে আসে এবং ব্যবহৃত ইন্টারফেস তার কারণসহ দেখায় কি না যাচাই করি।
    it("New zone: loads the interfaces of the chosen router and marks one that is already used", () => {
        const fields = HotspotZoneFormFieldSchema("create", t);
        const interfaceField = field(fields, "interface") as DropdownFieldConfig;

        expect(interfaceField.type).toBe("dropdown");
        expect(interfaceField.dependsOn?.field).toBe("network_id");
        expect(interfaceField.dependsOn?.buildApi(7)).toBe("/hotspot-zones/router-interfaces/7");
        expect(interfaceField.valueMapping?.formatLabel?.({ name: "ether3", taken: "pppoe" }))
            .toBe('hotspot.zone.interface.option_taken:{"name":"ether3","by":"hotspot.zone.interface.taken.pppoe"}');
        expect(interfaceField.valueMapping?.formatLabel?.({ name: "vlan-210", taken: null })).toBeNull();
        expect(field(fields, "network_id").disabled).toBeFalsy();
    });

    // জোন সম্পাদনায় রাউটার, ইন্টারফেস ও রেঞ্জ দেখা যায় কিন্তু বদলানো যায় না কি না যাচাই করি।
    it("Edit zone: shows the router, interface and range as fields that cannot be changed", () => {
        const fields = HotspotZoneFormFieldSchema("edit", t, "zone-uuid");

        expect(field(fields, "network_id").disabled).toBe(true);
        expect(field(fields, "interface")).toMatchObject({ type: "text", disabled: true });
        expect(field(fields, "address_range").disabled).toBe(true);
        expect(field(fields, "name").disabled).toBeFalsy();
    });
});

describe("hotspot router check", () => {
    beforeEach(() => {
        api.queries = [];
        api.result = { data: { success: true, data: READY } };
        translated.missing = [];
    });

    // রাউটার বাছাই না করা পর্যন্ত পরীক্ষা চলে না এবং কী করতে হবে তা দেখায় কি না যাচাই করি।
    it("No router chosen: asks to choose a router and does not ask the API", () => {
        renderCheck({ network_id: null, interface: "", address_range: "" });

        expect(screen.getByText("hotspot.zone.check.choose_router")).toBeInTheDocument();
        expect(api.queries.at(-1)?.enabled).toBe(false);
        expect(screen.queryByText(/hotspot\.zone\.check\.reachable/)).not.toBeInTheDocument();
    });

    // রাউটার, ইন্টারফেস ও সম্পূর্ণ রেঞ্জ দিয়ে পরীক্ষা চায়, অসম্পূর্ণ রেঞ্জ পাঠায় না, এবং প্রতিটি ফলাফল নিজের ভাষার লাইনে দেখায় কি না যাচাই করি।
    it("Router, interface and range chosen: checks them and shows each finding in the reader's language", () => {
        renderCheck({ network_id: 3, interface: "vlan-210", address_range: "10.30.0.0/22" }, "zone-uuid");

        expect(api.queries.at(-1)).toMatchObject({
            url: "hotspot-zones/router-check",
            enabled: true,
            params: { network_id: 3, interface: "vlan-210", address_range: "10.30.0.0/22", zone: "zone-uuid" },
        });
        expect(screen.getByText('hotspot.zone.check.reachable:{"version":"7.16"}')).toBeInTheDocument();
        expect(screen.getByText('hotspot.zone.check.interface_free:{"interface":"vlan-210"}')).toBeInTheDocument();
        expect(screen.getByText("hotspot.zone.check.dns_missing")).toBeInTheDocument();
    });

    // রেঞ্জ লেখা শেষ না হলে তা পরীক্ষায় পাঠানো হয় না কি না যাচাই করি।
    it("Address range still being typed: checks the router without the range", () => {
        renderCheck({ network_id: 3, interface: "", address_range: "10.30.0" });

        expect(api.queries.at(-1)?.params).toEqual({ network_id: 3 });
    });

    // রাউটারে সংযোগ না পেলে নিজস্ব বার্তা দেখায়, আর অচেনা ফলাফলের জন্য API-র ইংরেজি লেখা দেখায় কি না যাচাই করি।
    it("Router not reachable or an unknown finding: shows the unreachable line and falls back to the API's text", () => {
        translated.missing = ["hotspot.zone.check.new_finding"];
        api.result = {
            data: {
                success: true,
                data: {
                    ...READY,
                    reachable: false,
                    ready: false,
                    checks: [
                        { key: "reachable", level: "error", message: 'The router "Core" cannot be reached.' },
                        { key: "new_finding", level: "warning", message: "Something the web does not know yet." },
                    ],
                },
            },
        };

        renderCheck({ network_id: 3, interface: "", address_range: "" });

        expect(screen.getByText("hotspot.zone.check.unreachable")).toBeInTheDocument();
        expect(screen.getByText("Something the web does not know yet.")).toBeInTheDocument();
    });

    // পরীক্ষার অনুরোধ ব্যর্থ হলে ব্যর্থতার বার্তা দেখায় কি না যাচাই করি।
    it("Check request failed: says the check could not be read", () => {
        api.result = { isError: true };

        renderCheck({ network_id: 3, interface: "", address_range: "" });

        expect(screen.getByText("hotspot.zone.check.failed")).toBeInTheDocument();
    });
});
