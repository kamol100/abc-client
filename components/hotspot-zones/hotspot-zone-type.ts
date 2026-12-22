import { z } from "zod";

const NamedRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
}).passthrough();

/** running: on the router and switched on · off: switched off · not_set_up: the router part is missing. */
export const HOTSPOT_ZONE_STATES = ["running", "off", "not_set_up"] as const;
export type HotspotZoneState = (typeof HOTSPOT_ZONE_STATES)[number];

export const HotspotZoneRowSchema = z.object({
    /** The zone's uuid. */
    id: z.string(),
    name: z.string(),
    address: z.string().nullable().optional(),
    network_id: z.coerce.number(),
    network: NamedRefSchema.nullable().optional(),
    interface: z.string(),
    address_range: z.string().nullable().optional(),
    wifi_name: z.string().nullable().optional(),
    login_title: z.string().nullable().optional(),
    help_phone: z.string().nullable().optional(),
    online_sale: z.boolean(),
    sms_code: z.boolean(),
    status: z.boolean(),
    state: z.enum(HOTSPOT_ZONE_STATES),
    setup_error: z.string().nullable().optional(),
    /** The sessions job's last answer from the router; router_error says why it got none. */
    router_read_at: z.string().nullable().optional(),
    router_error: z.string().nullable().optional(),
    /** false: the owner's Admin role lacks the hotspot permissions, so it cannot sell here yet. null in a company zone. */
    owner_has_access: z.boolean().nullable().optional(),
    /** The reseller who sells in the zone; null when the company sells there itself. */
    owner_reseller_id: z.coerce.number().nullable().optional(),
    reseller: NamedRefSchema.nullable().optional(),
}).passthrough();

export type HotspotZoneRow = z.infer<typeof HotspotZoneRowSchema>;

export type HotspotZoneTotals = {
    total: number;
    running: number;
    off: number;
    not_set_up: number;
};

/** A network and prefix, e.g. 10.30.0.0/22. The API checks that it is private and free. */
export const ADDRESS_RANGE_PATTERN = /^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/;

const optionalText = (max: number) => z.string().max(max, { message: "hotspot.zone.errors.too_long" }).nullable().optional();

/** What can be written on create and on edit. */
const details = {
    name: z.string({
        required_error: "hotspot.zone.name.errors.required",
        invalid_type_error: "hotspot.zone.name.errors.required",
    }).trim().min(2, { message: "hotspot.zone.name.errors.min" }).max(100, { message: "hotspot.zone.errors.too_long" }),
    address: optionalText(255),
    wifi_name: optionalText(32),
    login_title: optionalText(100),
    help_phone: optionalText(32),
    owner_reseller_id: z.coerce.number().nullable().optional(),
    online_sale: z.boolean().optional().default(false),
    sms_code: z.boolean().optional().default(true),
    status: z.boolean().optional().default(true),
};

export const HotspotZoneFormSchema = z.object({
    ...details,
    network_id: z.coerce.number({
        required_error: "hotspot.zone.network.errors.required",
        invalid_type_error: "hotspot.zone.network.errors.required",
    }).min(1, { message: "hotspot.zone.network.errors.required" }),
    interface: z.string({
        required_error: "hotspot.zone.interface.errors.required",
        invalid_type_error: "hotspot.zone.interface.errors.required",
    }).min(1, { message: "hotspot.zone.interface.errors.required" }),
    address_range: z.string({
        required_error: "hotspot.zone.address_range.errors.required",
        invalid_type_error: "hotspot.zone.address_range.errors.required",
    }).trim().regex(ADDRESS_RANGE_PATTERN, { message: "hotspot.zone.address_range.errors.format" }),
});

/** The router, the interface and the range of a zone do not change: an edit does not send them. */
export const HotspotZoneEditSchema = z.object(details);

export type HotspotZoneFormInput = z.input<typeof HotspotZoneFormSchema>;
export type HotspotZonePayload = z.output<typeof HotspotZoneFormSchema>;

/** What already uses a router interface, so a zone cannot go there. */
export type InterfaceTaken = "zone" | "pppoe" | "hotspot";

export type RouterCheckFinding = {
    key: string;
    level: "ok" | "warning" | "error";
    /** The English text, shown when the key has no translation. */
    message: string;
    params?: Record<string, string>;
};

export type RouterCheck = {
    reachable: boolean;
    version: string | null;
    interfaces: { name: string; type: string; taken: InterfaceTaken | null }[];
    checks: RouterCheckFinding[];
    ready: boolean;
};
