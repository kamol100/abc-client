/** Staff use the admin ticket API, a client its own. */
export type TicketScope = "staff" | "client";

/** The browser address of a reply image (served by app/api/ticket-attachments). */
export function ticketAttachmentSrc(scope: TicketScope, attachmentId: string): string {
    return `/api/ticket-attachments/${scope}/${encodeURIComponent(attachmentId)}`;
}
