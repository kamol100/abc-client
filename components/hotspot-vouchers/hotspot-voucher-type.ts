import { z } from "zod";
import { VALIDITY_UNITS } from "@/components/hotspot-packages/hotspot-package-type";

export const HOTSPOT_VOUCHER_STATUSES = ["unused", "in_use", "finished", "cancelled"] as const;
export type HotspotVoucherStatus = (typeof HOTSPOT_VOUCHER_STATUSES)[number];

/** card: printed in a batch · online: bought on the login page · staff: made for one customer. */
export const HOTSPOT_VOUCHER_CHANNELS = ["card", "online", "staff"] as const;

const NamedRef = z.object({ id: z.union([z.string(), z.number()]), name: z.string() }).passthrough();

export const HotspotVoucherRowSchema = z.object({
    /** The voucher's uuid. */
    id: z.string(),
    code: z.string(),
    status: z.enum(HOTSPOT_VOUCHER_STATUSES),
    channel: z.enum(HOTSPOT_VOUCHER_CHANNELS),
    price: z.coerce.number(),
    validity_value: z.coerce.number(),
    validity_unit: z.enum(VALIDITY_UNITS),
    phone: z.string().nullable().optional(),
    mac: z.string().nullable().optional(),
    /** false on an unused voucher: the router does not know the code yet. */
    on_router: z.boolean(),
    first_login_at: z.string().nullable().optional(),
    ends_at: z.string().nullable().optional(),
    zone: NamedRef.nullable().optional(),
    package: NamedRef.nullable().optional(),
    batch: z.object({ id: z.string(), number: z.coerce.number() }).nullable().optional(),
    /** The zone owner; null when the company sells in the zone. */
    reseller: NamedRef.nullable().optional(),
    /** The signed-in side sells in the zone, so it may cancel the voucher. */
    manageable: z.boolean(),
}).passthrough();

export type HotspotVoucherRow = z.infer<typeof HotspotVoucherRowSchema>;

export type HotspotVoucherTotals = Record<HotspotVoucherStatus, number>;

/** What a card says about its package (also an option of the "Make vouchers" form). */
export type HotspotCardPackage = {
    id: string;
    name: string;
    download_mbps: number;
    validity_value: number;
    validity_unit: (typeof VALIDITY_UNITS)[number];
    data_limit_gb: number | null;
    devices: number;
    price: number;
    reseller_price: number;
};

/** A zone the signed-in side can make vouchers in now. */
export type HotspotSellableZone = {
    id: string;
    name: string;
    /** A batch here is paid from the reseller's wallet. */
    charges_wallet: boolean;
};

export type HotspotVoucherBatchRow = {
    /** The batch's uuid. */
    id: string;
    number: number;
    quantity: number;
    price: number;
    reseller_price: number;
    /** What the cards sell for. */
    total: number;
    /** What the batch cost the zone owner's wallet; 0 in a company zone. */
    wallet_charge: number;
    /** Vouchers nobody used yet, and those of them the router does not know. */
    unused: number;
    not_on_router: number;
    zone?: { id: string; name: string; wifi_name?: string | null; login_title?: string | null; help_phone?: string | null } | null;
    package?: HotspotCardPackage | null;
    holder?: { id: number; name: string } | null;
    reseller?: { id: number; name: string } | null;
    manageable: boolean;
    /** Only when one batch is opened. */
    vouchers?: { id: string; code: string; status: HotspotVoucherStatus; on_router: boolean }[];
    /** After a save or a push: what stopped the router, or null. */
    push_error?: string | null;
    created_at?: string | null;
};

export const HOTSPOT_CODE_STYLES = ["digits", "mixed"] as const;

/** One batch holds 500 vouchers at most (the API checks the same). */
export const MAX_BATCH = 500;

export const HotspotVoucherBatchFormSchema = z.object({
    zone_id: z.string({
        required_error: "hotspot.voucher.batch.zone.errors.required",
        invalid_type_error: "hotspot.voucher.batch.zone.errors.required",
    }).min(1, { message: "hotspot.voucher.batch.zone.errors.required" }),
    package_id: z.string({
        required_error: "hotspot.voucher.batch.package.errors.required",
        invalid_type_error: "hotspot.voucher.batch.package.errors.required",
    }).min(1, { message: "hotspot.voucher.batch.package.errors.required" }),
    quantity: z.coerce.number({
        required_error: "hotspot.voucher.batch.quantity.errors.range",
        invalid_type_error: "hotspot.voucher.batch.quantity.errors.range",
    }).int({ message: "hotspot.voucher.batch.quantity.errors.range" })
        .min(1, { message: "hotspot.voucher.batch.quantity.errors.range" })
        .max(MAX_BATCH, { message: "hotspot.voucher.batch.quantity.errors.range" }),
    code_style: z.enum(HOTSPOT_CODE_STYLES).optional().default("digits"),
    /** The staff member who holds the cards of a company zone; empty: the one who makes them. */
    holder_id: z.coerce.number().nullable().optional(),
});
