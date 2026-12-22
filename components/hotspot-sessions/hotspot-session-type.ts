import { z } from "zod";
import { HOTSPOT_VOUCHER_STATUSES } from "@/components/hotspot-vouchers/hotspot-voucher-type";

export const HOTSPOT_SESSION_STATES = ["online", "ended"] as const;
export type HotspotSessionState = (typeof HOTSPOT_SESSION_STATES)[number];

const NamedRef = z.object({ id: z.union([z.string(), z.number()]), name: z.string() }).passthrough();

/** One login of a voucher in a zone, as the routers were last read. */
export const HotspotSessionRowSchema = z.object({
    id: z.coerce.number(),
    online: z.boolean(),
    mac: z.string().nullable().optional(),
    ip: z.string().nullable().optional(),
    started_at: z.string(),
    ended_at: z.string().nullable().optional(),
    /** How long the session has run, or ran. */
    seconds: z.coerce.number(),
    download_bytes: z.coerce.number(),
    upload_bytes: z.coerce.number(),
    voucher: z.object({
        id: z.string(),
        code: z.string(),
        phone: z.string().nullable().optional(),
        status: z.enum(HOTSPOT_VOUCHER_STATUSES),
        ends_at: z.string().nullable().optional(),
        /** Everything the voucher has used, over all its sessions. */
        bytes_used: z.coerce.number(),
        data_limit_gb: z.coerce.number().nullable().optional(),
        package: z.string().nullable().optional(),
    }).nullable().optional(),
    zone: NamedRef.nullable().optional(),
    /** The zone owner; null when the company sells in the zone. */
    reseller: NamedRef.nullable().optional(),
    /** Online, and the signed-in side sells in the zone: it may end the session. */
    manageable: z.boolean(),
}).passthrough();

export type HotspotSessionRow = z.infer<typeof HotspotSessionRowSchema>;

export type HotspotSessionTotals = { total: number; online: number; ended: number };

/** A zone the signed-in side reads sessions of, with the last reading of its router. */
export type HotspotSessionZone = {
    id: string;
    name: string;
    router_read_at: string | null;
    /** Why the router gave no answer at the last reading; null while it answers. */
    router_error: string | null;
};

/** Seconds until the voucher ends, 0 when it is over, null when it has no end yet. */
export function secondsLeft(endsAt: string | null | undefined, now: number = Date.now()): number | null {
    if (!endsAt) return null;
    const end = new Date(endsAt).getTime();
    return Number.isNaN(end) ? null : Math.max(0, Math.round((end - now) / 1000));
}

/** The oldest reading among the zones: the list is at least this fresh. null when a zone was never read. */
export function oldestReading(zones: HotspotSessionZone[]): string | null {
    if (zones.length === 0 || zones.some((zone) => !zone.router_read_at)) return null;
    return zones.map((zone) => zone.router_read_at as string).sort()[0];
}
