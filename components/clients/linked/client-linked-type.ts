/**
 * Linked connections: one customer with several internet connections. Each connection is its own
 * client; the API groups them, and only linked connections may share a phone number.
 */

/**
 * Linking and unlinking, and saving a client linked to another one, have no permission of their
 * own: whoever may add a client may add it as another connection (API: ClientLinks::PERMISSION).
 */
export const CLIENT_LINK_PERMISSION = "clients.create";

/** The API's reason when a phone number belongs to a client the new connection can be linked to. */
export const PHONE_LINKABLE = "phone_linkable";

export type { LinkedClient } from "@/components/clients/client-type";

/** A client that already has the phone number being saved (`error.clients` of a refused save). */
export type PhoneHolder = {
    id: string;
    name: string;
    sid?: string | null;
    pppoe_username?: string | null;
    current_address?: string | null;
};

/**
 * The clients a refused save can be linked to: the API refused it with "phone_linkable" and named
 * who has the number. Empty for every other failure.
 */
export function phoneHoldersOf(error: unknown): PhoneHolder[] {
    const body = (error as { error?: { code?: unknown; clients?: unknown } } | null)?.error;
    if (!body || body.code !== PHONE_LINKABLE || !Array.isArray(body.clients)) return [];

    return body.clients.filter(
        (holder): holder is PhoneHolder =>
            !!holder &&
            typeof holder === "object" &&
            typeof (holder as PhoneHolder).id === "string" &&
            (holder as PhoneHolder).id !== "" &&
            typeof (holder as PhoneHolder).name === "string",
    );
}

/** "SID · PPPoE username" of a connection, with whatever of the two it has. */
export function connectionIdentity(connection: { sid?: string | null; pppoe_username?: string | null }): string {
    return [connection.sid, connection.pppoe_username].filter((part) => !!part).join(" · ");
}
