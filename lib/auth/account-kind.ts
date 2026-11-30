/**
 * Which login made the session. Staff and subscribers share one NextAuth cookie, so signing in to
 * the customer portal in one tab replaces a staff session in every other tab of that browser.
 * Staff pages must not run with a subscriber token: the staff API answers it with 403 `staff_only`.
 */
export type AccountKind = "staff" | "client";

/** Subscriber login endpoint (`/login` form). Staff sign in through `/auth/login`. */
export const CLIENT_AUTH_API = "/auth/client";

/** API error code for a subscriber token on a staff route. */
export const STAFF_ONLY_ERROR_CODE = "staff_only";

export function accountKindForLoginApi(api: string): AccountKind {
  return api === CLIENT_AUTH_API ? "client" : "staff";
}

/** Sessions created before this field existed have none; they are treated as unknown. */
export function accountKindFromToken(token: unknown): AccountKind | null {
  if (typeof token !== "object" || token === null || !("account_kind" in token)) return null;
  const kind = token.account_kind;
  return kind === "staff" || kind === "client" ? kind : null;
}

/** True when the staff API refused the call because the session is a subscriber's. */
export function isStaffOnlyRejection(response: unknown): boolean {
  return (
    typeof response === "object" &&
    response !== null &&
    "code" in response &&
    response.code === STAFF_ONLY_ERROR_CODE
  );
}
