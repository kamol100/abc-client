/**
 * What the browser keeps while a staff account is impersonating another: the token of the
 * account that started it (to come back) and the impersonation chain.
 *
 * Both belong to one signed-in session. They are removed whenever that session ends (logout,
 * browser-close logout) and again when the login form opens, which also covers an expired
 * session, so the next account on this browser never finds another account's token.
 */
export const ORIGINAL_TOKEN_KEY = "isp_original_token";
export const IMPERSONATION_STATE_KEY = "isp_impersonation_state";

export function clearImpersonationStorage(): void {
  try {
    window.localStorage.removeItem(ORIGINAL_TOKEN_KEY);
    window.localStorage.removeItem(IMPERSONATION_STATE_KEY);
  } catch {
    // Storage is blocked (private mode): nothing was kept.
  }
}
