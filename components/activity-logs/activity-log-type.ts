import { z } from "zod";

export const ActivityLogChangesSchema = z.object({
    old: z.record(z.unknown()).optional(),
    attributes: z.record(z.unknown()).optional(),
});

export type ActivityLogChanges = z.infer<typeof ActivityLogChangesSchema>;

export const ActivityLogRowSchema = z.object({
    id: z.coerce.number(),
    company: z.string().optional(),
    reseller: z.string().optional(),
    subject: z.string(),
    description: z.string(),
    /** The visitor's IP; null on entries written by jobs and the scheduler, and on older entries. */
    ip_address: z.string().nullish(),
    updated_at: z.string(),
    changes: ActivityLogChangesSchema.optional(),
    deletable: z.boolean().optional(),
}).passthrough();

export type ActivityLogRow = z.infer<typeof ActivityLogRowSchema>;
