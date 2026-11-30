import { auth } from "@/auth/auth";
import { proxySessionImage } from "@/lib/images/proxy-private-image";
import { readBoundedBody, supportMutationAllowed } from "@/lib/platform-support/attachment-proxy";

import type { TicketScope } from "@/lib/tickets/ticket-attachment-src";

const ID = /^[0-9a-f-]{1,64}$/i;
/** Three images of 5 MB, the text and the form overhead. */
export const TICKET_REPLY_MAX_REQUEST_BYTES = 16 * 1024 * 1024;

function scopeOf(value: string): TicketScope | null {
    return value === "staff" || value === "client" ? value : null;
}

function jsonError(status: number, message: string): Response {
    return Response.json({ success: false, status, message }, { status, headers: { "Cache-Control": "private, no-store" } });
}

/** Sends a reply with images (multipart) to the ticket API with the session token. */
export async function proxyTicketReply(request: Request, scopeValue: string, ticketId: string): Promise<Response> {
    const scope = scopeOf(scopeValue);
    if (!scope || !ID.test(ticketId)) return jsonError(404, "Ticket not found.");
    if (!supportMutationAllowed(request)) return jsonError(403, "This reply must come from the same site.");

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("multipart/form-data")) return jsonError(422, "The reply must be a form.");

    const body = await readBoundedBody(request, TICKET_REPLY_MAX_REQUEST_BYTES);
    if (!body) return jsonError(413, "The images are too large.");

    const session = (await auth()) as { token?: unknown } | null;
    const token = typeof session?.token === "string" ? session.token : "";
    if (!token) return jsonError(401, "Unauthenticated.");

    const apiBase = process.env.NEXTAPI_URL;
    if (!apiBase) return jsonError(500, "API is not configured.");

    const path = scope === "client" ? `/api/v1/client-tickets/${ticketId}/messages` : `/api/v1/tickets/${ticketId}/messages`;
    const copy = new ArrayBuffer(body.byteLength);
    new Uint8Array(copy).set(body);
    const upstream = await fetch(`${apiBase}${path}`, {
        method: "POST",
        headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            "X-Requested-With": "XMLHttpRequest",
            "Content-Type": contentType,
        },
        body: copy,
        cache: "no-store",
    });

    const payload: unknown = await upstream.json().catch(() => ({ success: false, message: "Unable to process request" }));
    return Response.json(payload, { status: upstream.status, headers: { "Cache-Control": "private, no-store" } });
}

/** Streams one reply image, checked by the API for this session. */
export async function proxyTicketAttachment(scopeValue: string, attachmentId: string): Promise<Response> {
    const scope = scopeOf(scopeValue);
    if (!scope || !ID.test(attachmentId)) return jsonError(404, "Image not found.");

    return proxySessionImage(
        scope === "client"
            ? `/api/v1/client-ticket-attachments/${attachmentId}`
            : `/api/v1/ticket-attachments/${attachmentId}`,
    );
}
