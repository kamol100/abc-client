import "server-only";
import { headers } from "next/headers";
import { visitorForwardHeaders } from "@/lib/auth/visitor-ip-forwarding";

/**
 * The visitor-IP headers for an API call made while this server answers a browser request (a Server Action
 * or a Route Handler). Outside a request there is no visitor, so nothing is forwarded.
 */
export async function requestForwardHeaders(): Promise<Record<string, string>> {
    try {
        return visitorForwardHeaders(await headers());
    } catch {
        return {};
    }
}
