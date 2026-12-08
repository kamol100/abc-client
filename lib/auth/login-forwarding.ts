/**
 * The web app signs in from its own server, so the API sees this server's IP for every
 * visitor. To limit login attempts per visitor, the server forwards the visitor's IP with
 * a shared secret (LOGIN_FORWARD_SECRET, the same value as in the API's env). Without the
 * secret nothing is forwarded, and the API counts every web login under this server's IP.
 */
export const LOGIN_CLIENT_IP_HEADER = "X-Login-Client-Ip";
export const LOGIN_FORWARD_SECRET_HEADER = "X-Login-Forward-Secret";

/**
 * The visitor's IP as the proxy in front of this server saw it: X-Real-IP, or else the
 * last X-Forwarded-For entry (the one the nearest proxy added; earlier entries come
 * from the visitor and can be anything).
 */
export function visitorIp(headers: Headers): string | null {
    const realIp = headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;

    const forwardedFor = headers.get("x-forwarded-for");
    if (!forwardedFor) return null;
    const entries = forwardedFor
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
    return entries.at(-1) ?? null;
}

export function loginForwardHeaders(
    headers: Headers,
    secret: string | undefined = process.env.LOGIN_FORWARD_SECRET,
): Record<string, string> {
    const ip = visitorIp(headers);
    if (!secret || !ip) return {};
    return {
        [LOGIN_CLIENT_IP_HEADER]: ip,
        [LOGIN_FORWARD_SECRET_HEADER]: secret,
    };
}
