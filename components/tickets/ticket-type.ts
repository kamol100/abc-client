import { z } from "zod";

const optionalNumber = z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce.number().optional()
);

const optionalUuid = z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.string().uuid().optional()
);

const RefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
}).passthrough();

export const TicketRowSchema = z.object({
    id: z.coerce.number(),
    ticket_code: z.string(),
    message: z.string(),
    priority: z.enum(["low", "medium", "high"]),
    status: z.enum(["open", "in_progress", "resolved", "closed"]),
    client: RefSchema.extend({
        uuid: z.string().nullable().optional(),
        phone: z.string().nullable().optional(),
        current_address: z.string().nullable().optional(),
    }).nullable().optional(),
    subject: RefSchema.nullable().optional(),
    tag: z.array(RefSchema).nullable().optional(),
    /** Every assignee, first assigned first. Older API versions send only `staff`. */
    assignees: z.array(RefSchema).nullable().optional(),
    /** The first assignee. */
    staff: RefSchema.nullable().optional(),
    /** Who opened the ticket (a staff account), when the API sends it. */
    user: RefSchema.nullable().optional(),
    messages_count: z.coerce.number().optional(),
    created_at: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
}).passthrough();

export type TicketRow = z.infer<typeof TicketRowSchema>;

export const TicketMessageSchema = z.object({
    id: z.coerce.number(),
    message: z.string(),
    /** A staff-only note the client does not see. */
    is_internal: z.boolean().optional(),
    /** Images on the reply; each is read through app/api/ticket-attachments. */
    attachments: z.array(z.object({
        id: z.string(),
        mime: z.string().optional(),
        width: z.coerce.number().nullable().optional(),
        height: z.coerce.number().nullable().optional(),
        name: z.string().nullable().optional(),
    })).optional(),
    staff: RefSchema.nullable().optional(),
    client: RefSchema.nullable().optional(),
    created_at: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
}).passthrough();

export type TicketMessage = z.infer<typeof TicketMessageSchema>;

export const TicketCreateSchema = z.object({
    client_id: optionalNumber,
    client_uuid: optionalUuid,
    subject_id: z.coerce.number({
        required_error: "ticket.subject.errors.required",
    }),
    tag_id: z.array(z.coerce.number()).optional(),
    /** Every assignee (staff ids); an empty list leaves the ticket unassigned. */
    assigned_to_ids: z.array(z.coerce.number()).optional(),
    message: z.string({
        required_error: "ticket.message.errors.required",
    }).min(2, { message: "ticket.message.errors.min" }),
    priority: z.enum(["low", "medium", "high"]).default("medium"),
    status: z.enum(["open", "in_progress", "resolved", "closed"]).default("open"),
}).superRefine((value, context) => {
    const clientIdentifierCount = [value.client_id, value.client_uuid].filter(
        (clientIdentifier) => clientIdentifier !== undefined
    ).length;

    if (clientIdentifierCount === 0) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["client_id"],
            message: "ticket.client.errors.required",
        });
    }

    if (clientIdentifierCount > 1) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["client_id"],
            message: "ticket.client.errors.one_identifier",
        });
    }
});

export type TicketCreateInput = z.input<typeof TicketCreateSchema>;
export type TicketCreatePayload = z.output<typeof TicketCreateSchema>;

/** The text of a reply. It may be empty when the reply carries images; the reply forms check that. */
export const TicketReplySchema = z.object({
    message: z.string().optional(),
});

/** A reply needs text or at least one image. */
export function replyIsEmpty(message: string | undefined, imageCount: number): boolean {
    return (message ?? "").trim() === "" && imageCount === 0;
}

export type TicketReplyInput = z.input<typeof TicketReplySchema>;

export const PRIORITY_OPTIONS = [
    { value: "low", label: "ticket.priority.low" },
    { value: "medium", label: "ticket.priority.medium" },
    { value: "high", label: "ticket.priority.high" },
] as const;

export const STATUS_OPTIONS = [
    { value: "open", label: "ticket.status.open" },
    { value: "in_progress", label: "ticket.status.in_progress" },
    { value: "resolved", label: "ticket.status.resolved" },
    { value: "closed", label: "ticket.status.closed" },
] as const;
