/**
 * The client type (`clients.type`), as the API saves it (ClientType in the backend).
 *
 * Home is a PPPoE user that the app creates and manages on the MikroTik. Corporate is a
 * static IP line: it has no PPPoE user, so nothing of it is on the MikroTik.
 */
export const CLIENT_TYPE_HOME = "1";
export const CLIENT_TYPE_CORPORATE = "2";

/** True for a corporate client. Anything else (empty, older values) is a Home client. */
export function isCorporateClient(type: unknown): boolean {
    return String(type ?? "") === CLIENT_TYPE_CORPORATE;
}
