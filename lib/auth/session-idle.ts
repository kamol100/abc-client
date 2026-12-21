/**
 * When the staff app was last used in this browser, for the "Session expire time" setting.
 *
 * "Used" is something the person did (a click, a key, a scroll), never a background refresh.
 * The time is kept in localStorage, so every tab of the app shares one clock: working in one
 * tab keeps the others signed in. The API keeps its own copy (POST /session/activity) and
 * refuses the session once it is idle too long, so this file only decides what the page does.
 *
 * Nothing here is a credential: the value is a timestamp.
 */

const LAST_ACTIVE_KEY = "isp.staff-last-active";

/** Remember that the app is in use now. Call it right after a staff sign-in too, so an old session's time is gone. */
export function markSessionActive(now: number = Date.now()): void {
  try {
    window.localStorage.setItem(LAST_ACTIVE_KEY, String(now));
  } catch {
    // Storage is blocked: lastSessionActivity() then answers null and nobody is logged out by the page.
  }
}

/** When the app was last used in any tab, in milliseconds. Null when it is not known. */
export function lastSessionActivity(): number | null {
  try {
    const value = Number(window.localStorage.getItem(LAST_ACTIVE_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Has the app been unused for longer than the expire time? Never when the last use is not known. */
export function sessionIdleExpired(lastActive: number | null, minutes: number, now: number = Date.now()): boolean {
  return minutes > 0 && lastActive !== null && now - lastActive > minutes * 60_000;
}
