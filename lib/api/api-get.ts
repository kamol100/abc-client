import { apiProxyPath } from "@/lib/api/api-proxy-url";

type ApiGetOptions = {
    url: string;
    version?: string;
};

/**
 * Some API errors (a route model binding 404) carry no `status` in the body. The HTTP status
 * is added so callers can tell a missing record from other failures.
 */
function withHttpStatus(body: unknown, response: Response): unknown {
    if (response.ok || !body || typeof body !== "object" || Array.isArray(body)) return body;
    const envelope = body as Record<string, unknown>;
    return {
        ...envelope,
        success: false,
        status: typeof envelope.status === "number" ? envelope.status : response.status,
    };
}

/**
 * GET through the read proxy Route Handler. Returns the API envelope exactly like `useFetch` did,
 * including `{ success: false, … }` when the network fails or the body is not JSON.
 */
export async function apiGet({ url, version = "v1" }: ApiGetOptions): Promise<unknown> {
    try {
        const response = await fetch(apiProxyPath(url, version), {
            method: "GET",
            headers: { Accept: "application/json" },
            cache: "no-store",
        });
        const body: unknown = await response.json();
        return withHttpStatus(body, response);
    } catch {
        return {
            success: false,
            message: "Unable to process request",
            error: null,
            status: 500,
        };
    }
}
