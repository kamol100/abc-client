import { parseApiError } from "@/lib/helper/helper";

/** A failed API envelope. The message stays compatible with existing Error checks. */
export class ApiRequestError extends Error {
    readonly status?: number;
    readonly code?: string;
    /** The API's translation key and its values, when the refusal carries one (read by apiErrorKey). */
    readonly message_key?: string;
    readonly params?: Record<string, unknown>;

    constructor(message: string, status?: number, code?: string, messageKey?: string, params?: Record<string, unknown>) {
        super(message);
        this.name = "ApiRequestError";
        this.status = status;
        this.code = code;
        this.message_key = messageKey;
        this.params = params;
    }
}

export function apiRequestError(response: unknown): ApiRequestError {
    const message = parseApiError(response);
    const body = response && typeof response === "object"
        ? response as { status?: unknown; error?: { code?: unknown; message_key?: unknown; params?: unknown } }
        : {};
    const status = typeof body.status === "number" ? body.status : undefined;
    const code = typeof body.error?.code === "string" ? body.error.code : undefined;
    const text = typeof message === "string" && message !== "" ? message : "Request failed";
    const messageKey = typeof body.error?.message_key === "string" && body.error.message_key !== "" ? body.error.message_key : undefined;
    const params = body.error?.params && typeof body.error.params === "object" ? body.error.params as Record<string, unknown> : undefined;
    return new ApiRequestError(text, status, code, messageKey, params);
}

/** No permission (403). The answer is the same on the next try, so a query does not retry it. */
export function isRefusal(error: unknown): boolean {
    return error instanceof ApiRequestError && error.status === 403;
}
