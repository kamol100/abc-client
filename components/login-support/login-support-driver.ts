/**
 * Where the help window sends a guest's requests: the public API on the login page, or an
 * in-memory stand-in for the settings page preview (nothing leaves the browser there).
 */
import {
    lookupGuestThreads,
    replyToGuestThread,
    startGuestThread,
    type GuestResult,
} from "@/components/login-support/login-support-api";
import type { GuestKind, GuestMessage, GuestThread } from "@/components/login-support/login-support-model";

export interface GuestDriver {
    start(input: { kind: GuestKind; type_id: string; type_name: string; name: string; phone: string; body: string; token: string; client_request_id: string }): Promise<GuestResult<GuestThread>>;
    lookup(items: { uuid: string; token: string; after?: number | null }[], withMessages: boolean): Promise<GuestResult<{ threads: GuestThread[] }>>;
    reply(uuid: string, body: { token: string; body: string; client_request_id: string }): Promise<GuestResult<{ message: GuestMessage }>>;
}

export const apiDriver: GuestDriver = {
    start: ({ type_name: _typeName, ...input }) => startGuestThread(input),
    lookup: lookupGuestThreads,
    reply: replyToGuestThread,
};

/** The settings preview: threads live in this object until the page closes. */
export function previewDriver(): GuestDriver {
    const threads = new Map<string, { thread: GuestThread; messages: GuestMessage[] }>();
    let counter = 0;
    const message = (sequence: number, body: string, author: string): GuestMessage => ({
        uuid: `preview-${sequence}-${Date.now()}`,
        sequence,
        side: "guest",
        author,
        body,
        images: 0,
        created_at: new Date().toISOString(),
    });
    const strip = (entry: { thread: GuestThread; messages: GuestMessage[] }, after: number | null | undefined, withMessages: boolean): GuestThread => ({
        ...entry.thread,
        last_sequence: entry.messages.length,
        ...(withMessages ? { messages: entry.messages.filter((item) => after == null || item.sequence > after) } : {}),
    });

    return {
        async start(input) {
            counter += 1;
            const uuid = `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
            const thread: GuestThread = {
                uuid,
                reference: `${input.kind === "chat" ? "PS-C" : "PS-I"}-${counter}`,
                kind: input.kind,
                type: input.type_name,
                status: "open",
                can_reply: true,
                last_sequence: 1,
                last_activity_at: new Date().toISOString(),
                linked_issue_uuid: null,
            };
            threads.set(uuid, { thread, messages: [message(1, input.body, input.name)] });
            return { ok: true, data: thread };
        },
        async lookup(items, withMessages) {
            const found = items.flatMap((item) => {
                const entry = threads.get(item.uuid);
                return entry ? [strip(entry, item.after, withMessages)] : [];
            });
            return { ok: true, data: { threads: found } };
        },
        async reply(uuid, body) {
            const entry = threads.get(uuid);
            if (!entry) return { ok: false, code: "platform_support.not_found", message: null };
            const next = message(entry.messages.length + 1, body.body, entry.messages[0]?.author ?? "");
            entry.messages.push(next);
            return { ok: true, data: { message: next } };
        },
    };
}
