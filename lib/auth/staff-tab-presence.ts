/**
 * Knows whether the staff app is still open somewhere in this browser.
 *
 * Used by the "log out when the browser is closed" setting. A browser never tells a page
 * that it is closing for good, so the app works it out on the next visit:
 *
 *   - a tab that was signed in (or already checked) carries a marker in sessionStorage.
 *     The marker survives a refresh and is gone when the tab is closed;
 *   - a tab without the marker asks whether another staff tab is open. If one is, the
 *     browser was never closed (the user only opened a new tab). If none is, every tab
 *     was closed since the sign-in.
 *
 * "Open" is a Web Lock held for the life of the page, which the browser frees by itself
 * when the tab closes. Pages served over plain http have no Web Locks; there the tabs
 * answer each other over a BroadcastChannel instead.
 *
 * Nothing here is a credential: the marker is the fixed text "1".
 */

const MARKER_KEY = "isp.staff-tab";
const PRESENCE_NAME = "isp.staff-tab";
const PING = "ping";
const PONG = "pong";
/** How long a tab waits for another tab to answer over the BroadcastChannel. */
const ANSWER_TIMEOUT_MS = 400;

/** Remember that this tab belongs to a signed-in staff session. Call it right after a staff sign-in. */
export function markStaffTab(): void {
  try {
    window.sessionStorage.setItem(MARKER_KEY, "1");
  } catch {
    // Storage is blocked: isStaffTabMarked() then answers true, so nobody is logged out by mistake.
  }
}

/** Was this tab signed in, or already checked, since it was opened? True when storage cannot be read. */
export function isStaffTabMarked(): boolean {
  try {
    return window.sessionStorage.getItem(MARKER_KEY) === "1";
  } catch {
    return true;
  }
}

function locksOf(): LockManager | null {
  return typeof navigator !== "undefined" && "locks" in navigator ? navigator.locks : null;
}

function openChannel(): BroadcastChannel | null {
  return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(PRESENCE_NAME);
}

/**
 * Mark this tab and show the other tabs it is open, until the returned function is called
 * or the tab is closed.
 */
export function holdStaffTab(): () => void {
  markStaffTab();

  const locks = locksOf();
  if (locks) {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    // A shared lock: every open tab holds one, none waits for another.
    void locks.request(PRESENCE_NAME, { mode: "shared" }, () => held).catch(() => {});
    return () => release();
  }

  const channel = openChannel();
  if (!channel) return () => {};
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (event.data === PING) channel.postMessage(PONG);
  };
  return () => channel.close();
}

/** Is the staff app open in another tab or window? True when the browser cannot tell. */
export async function anotherStaffTabIsOpen(): Promise<boolean> {
  const locks = locksOf();
  if (locks) {
    try {
      const state = await locks.query();
      return (state.held ?? []).some((lock) => lock.name === PRESENCE_NAME);
    } catch {
      return true;
    }
  }

  const channel = openChannel();
  if (!channel) return true;
  return new Promise<boolean>((resolve) => {
    const finish = (answer: boolean) => {
      window.clearTimeout(timer);
      channel.close();
      resolve(answer);
    };
    const timer = window.setTimeout(() => finish(false), ANSWER_TIMEOUT_MS);
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (event.data === PONG) finish(true);
    };
    channel.postMessage(PING);
  });
}
