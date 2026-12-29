import type { DateRange } from "react-day-picker";
import { z } from "zod";
import { toApiDateString } from "@/lib/helper/helper";

/** A zone row: id null = bills with no zone. */
export const InvoiceDueZoneRowSchema = z.object({
    zone_id: z.number().nullable(),
    zone: z.string().nullable(),
    invoices: z.coerce.number().catch(0),
    clients: z.coerce.number().catch(0),
    due_amount: z.coerce.number().catch(0),
});

export const InvoiceDueZoneSummarySchema = z.object({
    zones: z.array(InvoiceDueZoneRowSchema).catch([]),
    total: z
        .object({
            invoices: z.coerce.number().catch(0),
            clients: z.coerce.number().catch(0),
            due_amount: z.coerce.number().catch(0),
        })
        .catch({ invoices: 0, clients: 0, due_amount: 0 }),
});

export const InvoiceDueZoneBillSchema = z.object({
    uuid: z.string(),
    trackID: z.string().nullable().catch(null),
    status: z.string().nullable().catch(null),
    create_date: z.string().nullable().catch(null),
    due_date: z.string().nullable().catch(null),
    amount: z.coerce.number().catch(0),
    paid: z.coerce.number().catch(0),
    due_amount: z.coerce.number().catch(0),
    client: z
        .object({
            uuid: z.string().nullable().catch(null),
            name: z.string().nullable().catch(null),
            client_id: z.string().nullable().catch(null),
            phone: z.string().nullable().catch(null),
            pppoe_username: z.string().nullable().catch(null),
        })
        .nullable()
        .catch(null),
    zone: z.object({ id: z.number(), name: z.string().nullable() }).nullable().catch(null),
});

export type InvoiceDueZoneRow = z.infer<typeof InvoiceDueZoneRowSchema>;
export type InvoiceDueZoneSummary = z.infer<typeof InvoiceDueZoneSummarySchema>;
export type InvoiceDueZoneBill = z.infer<typeof InvoiceDueZoneBillSchema>;

/** Which zone the bill list shows: every zone, bills with no zone, or one zone id. */
export type InvoiceDueZoneKey = "all" | "none" | number;

/** A row of the zone table, with the "All zones" row first. */
export type InvoiceDueZoneTableRow = InvoiceDueZoneRow & { key: InvoiceDueZoneKey };

export function zoneKeyOf(row: InvoiceDueZoneRow): InvoiceDueZoneKey {
    return row.zone_id === null ? "none" : row.zone_id;
}

/** The value sent as zone_id, or undefined for every zone. */
export function zoneParam(key: InvoiceDueZoneKey): string | undefined {
    if (key === "all") return undefined;
    return String(key);
}

/** The invoice date range as the API reads it: `from,to`, or one day. */
export function createDateParam(range: DateRange | undefined): string | null {
    const from = range?.from ? toApiDateString(range.from) : null;
    if (!from) return null;
    const to = range?.to ? toApiDateString(range.to) : null;
    return to ? `${from},${to}` : from;
}

/** The zone table rows: "All zones" (the totals) first, then each zone. */
export function zoneTableRows(summary: InvoiceDueZoneSummary): InvoiceDueZoneTableRow[] {
    if (summary.zones.length === 0) return [];
    return [
        { key: "all", zone_id: null, zone: null, ...summary.total },
        ...summary.zones.map((row) => ({ ...row, key: zoneKeyOf(row) })),
    ];
}
