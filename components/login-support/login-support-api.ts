/**
 * The public login support endpoints, called from the guest's browser (no login).
 * The thread secret travels in the request body, never in a URL.
 */
import type { GuestKind, GuestMessage, GuestThread } from "@/components/login-support/login-support-model";

const API_BASE = (process.env.NEXT_PUBLIC_API ?? "").replace(/\/$/, "");

type Envelope<T> = {
    success?: boolean;
    data?: T;
    errors?: Record<string, string[]>;
    error?: { code?: string; message?: string; errors?: Record<string, string[]> };
    message?: string;
};

export type GuestResult<T> = { ok: true; data: T } | { ok: false; code: string | null; message: string | null };

async function post<T>(path: string, body: Record<string, unknown>): Promise<GuestResult<T>> {
    try {
        const response = await fetch(`${API_BASE}/api/v1/public/login-support/${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify(body),
        });
        const result = (await response.json()) as Envelope<T>;
        if (response.ok && result.success !== false && result.data !== undefined) {
            return { ok: true, data: result.data };
        }
        return {
            ok: false,
            code: result.error?.code ?? (response.status === 429 ? "too_many_requests" : null),
            message: result.error?.message ?? result.message ?? null,
        };
    } catch {
        return { ok: false, code: null, message: null };
    }
}

export function startGuestThread(body: {
    kind: GuestKind;
    type_id: string;
    name: string;
    phone: string;
    body: string;
    token: string;
    client_request_id: string;
}) {
    return post<GuestThread>("threads", { host: window.location.hostname, ...body });
}

export function lookupGuestThreads(threads: { uuid: string; token: string; after?: number | null }[], withMessages: boolean) {
    return post<{ threads: GuestThread[] }>("threads/lookup", { threads, with_messages: withMessages });
}

export function replyToGuestThread(uuid: string, body: { token: string; body: string; client_request_id: string }) {
    return post<{ message: GuestMessage }>(`threads/${encodeURIComponent(uuid)}/messages`, body);
}

/** The translation key for a refused request; the server's own words are not shown to guests. */
export function guestErrorKey(code: string | null): string {
    switch (code) {
        case "login_support.too_many_open":
            return "login_support.errors.too_many_open";
        case "login_support.too_many_starts":
        case "too_many_requests":
            return "login_support.errors.too_many_starts";
        case "login_support.unavailable":
            return "login_support.errors.unavailable";
        case "platform_support.closed":
            return "login_support.errors.closed";
        case "platform_support.not_found":
            return "login_support.errors.not_found";
        default:
            return "login_support.errors.failed";
    }
}
