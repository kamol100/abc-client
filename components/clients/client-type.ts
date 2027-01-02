import { z } from "zod";
import { isCorporateClient } from "@/components/clients/client-kind";
import { InvoiceTypeRefSchema } from "@/components/invoices/invoice-type";
import { normalizeDateOnlyInput } from "@/lib/helper/helper";
import { requiredBdMobile } from "@/lib/phone";

const isBlankClientValue = (value: unknown): boolean =>
    value === undefined ||
    value === null ||
    value === "" ||
    value === "$undefined" ||
    value === "undefined";

const nullableText = z.preprocess(
    (value) => (isBlankClientValue(value) ? null : value),
    z.string().nullable(),
);

const nullableCoercedText = z.preprocess(
    (value) => (isBlankClientValue(value) || value === "null" ? null : value),
    z.coerce.string().nullable(),
);

const nullableInt = z.preprocess(
    (value) => (isBlankClientValue(value) || value === "null" ? null : value),
    z.coerce.number().int().nullable(),
);

const requiredSelection = (message: string) =>
    z.preprocess((value) => {
        if (isBlankClientValue(value) || value === "null") return undefined;
        const parsed = typeof value === "number" ? value : Number(value);
        return Number.isFinite(parsed) ? parsed : undefined;
    }, z.number({
        required_error: message,
        invalid_type_error: message,
    }).int().min(1, { message }));

const dateOnlyField = z.preprocess((value) => {
    if (isBlankClientValue(value)) return null;
    const normalized = normalizeDateOnlyInput(value);
    return normalized === undefined ? null : normalized;
}, z.string().nullable());

const RefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
}).passthrough();

export const ClientPackageRefSchema = RefSchema.extend({
    bandwidth: z.string().nullable().optional(),
    price: z.union([z.number(), z.string(), z.null()]).optional(),
    buying_price: z.union([z.number(), z.string(), z.null()]).optional(),
}).passthrough();

export const InvoiceDueItemSchema = z.object({
    uuid: z.string(),
    trackID: z.string().optional(),
    invoice_type: InvoiceTypeRefSchema.nullable().optional(),
    amount: z.coerce.number().optional(),
    after_discount_amount: z.coerce.number().default(0),
    discount: z.coerce.number().default(0),
    line_total_discount: z.coerce.number().default(0),
    amount_paid: z.coerce.number().default(0),
    total_amount: z.coerce.number().default(0),
}).passthrough();

export type InvoiceDueItem = z.infer<typeof InvoiceDueItemSchema>;

/**
 * Another connection of the client's customer (`linked_clients` of GET /clients/{id}): one
 * customer with several internet connections, each its own client.
 */
export const LinkedClientSchema = z.object({
    id: z.string(),
    name: z.string(),
    sid: z.string().nullable().optional(),
    pppoe_username: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    status: z.coerce.number().nullable().optional(),
    current_address: z.string().nullable().optional(),
    package: ClientPackageRefSchema.nullable().optional(),
    total_due: z.coerce.number().nullable().optional(),
    /** It has the same phone number as the client on screen. */
    same_phone: z.boolean().optional(),
    /** The advance it holds. It pays only this connection's own bills. */
    wallet_balance: z.coerce.number().nullable().optional(),
    /** Its unpaid bills, in the shape of the client's own `invoiceDue`. */
    invoiceDue: z.array(InvoiceDueItemSchema).nullable().optional(),
});

export type LinkedClient = z.infer<typeof LinkedClientSchema>;

export const ClientRowSchema = z.object({
    id: z.coerce.string().optional(),
    uuid: z.string().optional(),
    sid: z.string().nullable().optional(),
    name: z.string(),
    client_id: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    pppoe_username: z.string().nullable().optional(),
    ip_address: z.string().nullable().optional(),
    mac_address: z.string().nullable().optional(),
    status: z.coerce.number().optional(),
    is_locked: z.boolean().optional(),
    connection_type: z.string().nullable().optional(),
    /** "1" Home (PPPoE user), "2" Corporate (static IP, no PPPoE user): see client-kind.ts. */
    type: z.string().nullable().optional(),
    connection_mode: z.string().nullable().optional(),
    billing_term: z.enum(["prepaid", "postpaid"]).nullable().optional(),
    discount: z.string().nullable().optional(),
    /** Whole taka added to every automatic monthly bill; 0 when there is none. */
    extra_charge: z.coerce.number().nullable().optional(),
    /** Why the extra charge is billed; with it the charge is its own invoice line. */
    charge_reason: z.string().nullable().optional(),
    payment_term: z.coerce.number().nullable().optional(),
    payment_deadline: z.string().nullable().optional(),
    current_address: z.string().nullable().optional(),
    permanent_address: z.string().nullable().optional(),
    termination_date: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
    zone: RefSchema.nullable().optional(),
    sub_zone: RefSchema.nullable().optional(),
    network: RefSchema.nullable().optional(),
    package: ClientPackageRefSchema.nullable().optional(),
    device: RefSchema.nullable().optional(),
    upazila: RefSchema.nullable().optional(),
    zone_id: z.coerce.number().nullable().optional(),
    sub_zone_id: z.coerce.number().nullable().optional(),
    network_id: z.coerce.number().nullable().optional(),
    package_id: z.coerce.number().nullable().optional(),
    device_id: z.coerce.number().nullable().optional(),
    invoiceDue: z.array(InvoiceDueItemSchema).nullable().optional(),
    /** Advance held in the client's wallet; the list and the detail API both send it. */
    wallet: z.object({ balance: z.coerce.number().optional() }).passthrough().nullable().optional(),
    /** Bound ONUs (OnuSummary in components/onu/onu-type.ts); only read for display. */
    onus: z.array(z.object({ id: z.string() }).passthrough()).nullable().optional(),
    /** One of several connections of a customer (linked connections); the list row sends it too. */
    is_linked: z.boolean().optional(),
    /** The customer's other connections (linked connections); detail API only. */
    linked_clients: z.array(LinkedClientSchema).nullable().optional(),
    router_info: z.object({
        ip_address: z.string().nullable().optional(),
        user_mac_address: z.string().nullable().optional(),
        uptime: z.string().nullable().optional(),
        last_logout: z.string().nullable().optional(),
        is_online: z.boolean().nullable().optional(),
    }).nullable().optional(),
}).passthrough();

export type ClientRow = z.infer<typeof ClientRowSchema>;

export function getClientId(client: Pick<ClientRow, "id" | "uuid">): string | undefined {
    return client.id ?? client.uuid;
}

/** The form of a Home client: it has a PPPoE user, so a username and a password. */
const HomeClientFormSchema = z.object({
    name: z.string({
        required_error: "client.name.errors.required",
    }).min(2, { message: "client.name.errors.min" }),
    phone: requiredBdMobile("common.phone_required"),
    email: nullableText,
    pppoe_username: z.string({
        required_error: "client.pppoe_username.errors.required",
        invalid_type_error: "client.pppoe_username.errors.required",
    }).min(1, {
        message: "client.pppoe_username.errors.required",
    }),
    pppoe_password: z.string({
        required_error: "client.pppoe_password.errors.required",
        invalid_type_error: "client.pppoe_password.errors.required",
    }).min(1, {
        message: "client.pppoe_password.errors.required",
    }),
    ip_address: nullableText,
    mac_address: nullableText,
    zone_id: nullableInt,
    sub_zone_id: nullableInt,
    network_id: requiredSelection("client.network.errors.required"),
    package_id: requiredSelection("client.package.errors.required"),
    device_id: nullableInt,
    upazila_id: z.preprocess((value) => {
        if (isBlankClientValue(value) || value === "null") return undefined;
        return value;
    }, z.coerce.number().int().optional()),
    payment_term: z.preprocess(
        (value) => (isBlankClientValue(value) ? 1 : value),
        z.coerce.number().int().min(1),
    ),
    payment_deadline: nullableInt,
    discount: nullableText,
    extra_charge: z.preprocess(
        (value) => (isBlankClientValue(value) || value === "null" ? 0 : value),
        z.coerce
            .number({ invalid_type_error: "client.extra_charge.errors.whole_number" })
            .int({ message: "client.extra_charge.errors.whole_number" })
            .min(0, { message: "client.extra_charge.errors.whole_number" }),
    ),
    charge_reason: z.preprocess(
        (value) => (isBlankClientValue(value) || value === "null" ? null : value),
        z.string().max(100, { message: "client.charge_reason.errors.max" }).nullable(),
    ),
    billing_term: z.preprocess(
        (value) => (isBlankClientValue(value) ? null : value),
        z.enum(["prepaid", "postpaid"]).nullable(),
    ),
    connection_type: nullableText,
    connection_mode: nullableText,
    connection_date: dateOnlyField,
    termination_date: dateOnlyField,
    current_address: nullableText,
    permanent_address: nullableText,
    adr_latitude: nullableCoercedText,
    adr_longitude: nullableCoercedText,
    father_name: nullableText,
    occupation: nullableText,
    nid_front: nullableText,
    nid_back: nullableText,
    photo: nullableText,
    note: nullableText,
    status: z.preprocess(
        (value) => (isBlankClientValue(value) ? 1 : value),
        z.coerce.number().int(),
    ),
    welcome_notification: z.preprocess(
        (value) => (isBlankClientValue(value) ? null : value),
        z.coerce.number().int().nullable(),
    ),
    login_sms_notification: z.preprocess(
        (value) => (value === undefined ? undefined : isBlankClientValue(value) || value === "null" ? null : value),
        z.coerce.number().int().nullable().optional(),
    ),
    cable_type: nullableText,
    cable_length: z.preprocess(
        (value) => (isBlankClientValue(value) ? 0 : value),
        z.coerce.number().int(),
    ),
    cable_id: z.preprocess(
        (value) => (value === undefined ? undefined : isBlankClientValue(value) || value === "null" ? null : value),
        z.string().nullable().optional(),
    ),
    cable_invoice: z.preprocess(
        (value) => (isBlankClientValue(value) ? 0 : value),
        z.coerce.number().int(),
    ),
    billing_type: nullableText,
    // The first internet bill of a new auto client (create only): the API's default is the full month.
    invoice_period: z.preprocess(
        // An edit form has no such field: nothing is sent.
        (value) => (value === undefined ? undefined : isBlankClientValue(value) ? null : value),
        z.enum(["full_month", "rest_of_month"]).nullable().optional(),
    ),
    invoice_day: z.preprocess(
        (value) => (isBlankClientValue(value) ? "01" : value),
        z.string(),
    ),
    fund: nullableText,
    type: nullableText,
    created_by: z.preprocess((value) => {
        if (isBlankClientValue(value) || value === "null" || (typeof value === "object" && value !== null)) {
            return undefined;
        }
        return value;
    }, z.coerce.number().int().optional()),
});

/** The form of a corporate client: no PPPoE user, so its form has no username or password. */
const CorporateClientFormSchema = HomeClientFormSchema.extend({
    pppoe_username: nullableText,
    pppoe_password: nullableText,
});

/**
 * The client form. Which fields are required follows the chosen type, and every field is
 * checked in one pass, so all the errors of the form show together.
 */
export const ClientFormSchema = z.unknown().transform((value, context) => {
    const type = typeof value === "object" && value !== null ? (value as { type?: unknown }).type : undefined;
    const result = (isCorporateClient(type) ? CorporateClientFormSchema : HomeClientFormSchema).safeParse(value);
    if (!result.success) {
        for (const issue of result.error.issues) context.addIssue(issue);
        return z.NEVER;
    }
    return result.data;
});

export type ClientFormInput = z.input<typeof HomeClientFormSchema>;
export type ClientPayload = z.output<typeof ClientFormSchema>;

export const ClientHistoryRowSchema = z.object({
    id: z.coerce.number(),
    description: z.string().nullable().optional(),
    staff: z.string().nullable().optional(),
    old_data: z.record(z.unknown()).nullable().optional(),
    new_data: z.record(z.unknown()).nullable().optional(),
    created_at: z.string().nullable().optional(),
}).passthrough();

export type ClientHistoryRow = z.infer<typeof ClientHistoryRowSchema>;

export const ClientSpeedSchema = z.object({
    upload_speed: z.string().nullable().optional(),
    download_speed: z.string().nullable().optional(),
});

export type ClientSpeed = z.infer<typeof ClientSpeedSchema>;

export const ClientActivitySchema = z.object({
    total: z.coerce.number(),
    online: z.coerce.number(),
    offline: z.coerce.number(),
    disabled: z.coerce.number(),
}).passthrough();

export type ClientActivity = z.infer<typeof ClientActivitySchema>;

/** Router/session info from API (e.g. client detail with router_info). */
export interface RouterInfo {
    ip_address?: string | null;
    user_mac_address?: string | null;
    uptime?: string | null;
    last_logout?: string | null;
    is_online?: boolean;
    /** The MikroTik's system identity, read from the router. */
    router_name?: string | null;
    /** Brand of the client's own router, from the MAC it dials in with (e.g. "TP-Link"); null when unknown. */
    client_router?: string | null;
}

export interface ClientUsagePeriod {
    upload_bytes: number;
    download_bytes: number;
    total_bytes: number;
    from: string;
    to: string;
    available: boolean;
    complete: boolean;
}

export interface ClientUsage {
    timezone: string;
    collected: boolean;
    collected_from: string | null;
    today: ClientUsagePeriod;
    this_month: ClientUsagePeriod;
    last_month: ClientUsagePeriod;
}
