import { z } from "zod";
import { VALIDITY_UNITS } from "@/components/hotspot-packages/hotspot-package-type";
import { HOTSPOT_VOUCHER_STATUSES } from "@/components/hotspot-vouchers/hotspot-voucher-type";

/** A package as a Wi-Fi customer sees it on the login page. */
export type HotspotPortalPackage = {
    id: string;
    name: string;
    download_mbps: number;
    validity_value: number;
    validity_unit: (typeof VALIDITY_UNITS)[number];
    data_limit_gb: number | null;
    devices: number;
    price: number;
};

/** What the login page of a zone shows. */
export type HotspotPortalZone = {
    id: string;
    name: string;
    title: string;
    wifi_name: string | null;
    help_phone: string | null;
    company: string | null;
    /** false: the zone is switched off; codes do not work for now. */
    running: boolean;
    /** Customers can buy a package here with bKash. */
    online_sale: boolean;
    /** The code is also sent by SMS after an online payment. */
    sms_code: boolean;
    packages: HotspotPortalPackage[];
};

export const HotspotPortalVoucherSchema = z.object({
    code: z.string(),
    status: z.enum(HOTSPOT_VOUCHER_STATUSES),
    /** false: the router has not been told yet; the code works within a minute or two. */
    on_router: z.boolean(),
    ends_at: z.string().nullable().optional(),
    package: z.string().nullable().optional(),
});

export type HotspotPortalVoucher = z.infer<typeof HotspotPortalVoucherSchema>;

export const HotspotCodeFormSchema = z.object({
    code: z
        .string({ required_error: "hotspot.portal.code.errors.required" })
        .trim()
        .min(1, { message: "hotspot.portal.code.errors.required" })
        .max(32, { message: "hotspot.portal.code.errors.required" }),
});

export type HotspotCodeFormInput = z.infer<typeof HotspotCodeFormSchema>;

export const HotspotBuyFormSchema = z.object({
    // A Bangladeshi mobile number: bKash pays from one and the code is sent there.
    phone: z
        .string({ required_error: "hotspot.portal.buy.phone.errors.required" })
        .trim()
        .regex(/^01[3-9]\d{8}$/, { message: "hotspot.portal.buy.phone.errors.format" }),
});

export type HotspotBuyFormInput = z.infer<typeof HotspotBuyFormSchema>;

/** What the router's own login page hands over, so this page can log the device in on the router. */
export type RouterHandOff = {
    /** The router's login address (its link-login-only). */
    login: string | null;
    /** Where the customer wanted to go before the router stopped them. */
    orig: string | null;
    mac: string | null;
    ip: string | null;
};

const MAC = /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/;

/** A web address a form may be sent to: http or https only, never a script. */
export function safeHttpUrl(value: string | null | undefined): string | null {
    if (!value) return null;
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
    } catch {
        return null;
    }
}

export function readHandOff(params: URLSearchParams): RouterHandOff {
    const mac = params.get("mac");

    return {
        login: safeHttpUrl(params.get("login")),
        orig: safeHttpUrl(params.get("orig")),
        mac: mac && MAC.test(mac) ? mac.toUpperCase() : null,
        ip: params.get("ip"),
    };
}

/** The address bKash sends the customer back to: this page, with the router's hand-over kept. */
export function buildReturnUrl(origin: string, zoneId: string, handOff: RouterHandOff): string {
    const url = new URL(`/hotspot/${encodeURIComponent(zoneId)}`, origin);
    if (handOff.login) url.searchParams.set("login", handOff.login);
    if (handOff.orig) url.searchParams.set("orig", handOff.orig);
    if (handOff.mac) url.searchParams.set("mac", handOff.mac);
    if (handOff.ip) url.searchParams.set("ip", handOff.ip);

    return url.toString();
}
