import { ApiRequestError } from "@/lib/api/api-request-error";

export type ListErrorMessage = { key: string; params?: Record<string, unknown> };

/**
 * What an empty list says when its request failed, so a refusal is not read as "nothing here".
 * The API's own translation key wins (a subscription or reseller rule); a plain 403 is "no
 * permission"; anything else is "could not load".
 */
export function listErrorMessage(error: unknown): ListErrorMessage | null {
    if (!error) return null;

    if (error instanceof ApiRequestError) {
        if (error.message_key) return { key: error.message_key, params: error.params };
        // Subscription refusals arrive already as a translation key (see parseApiError).
        if (error.message.startsWith("subscription.")) return { key: error.message };
        if (error.status === 403) return { key: "data_table.no_permission" };
    }

    return { key: "data_table.load_failed" };
}
