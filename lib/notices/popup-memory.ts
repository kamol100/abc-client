/**
 * The notice popups already opened in this browser tab since sign-in. Kept in the tab's session
 * storage, so a reload or the next page does not open them again; forgotten at sign-out, so an
 * "every login" popup shows again after the next sign-in.
 */
const KEY = "notice-popups-shown";

export function readNoticePopups(): string[] {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((key): key is string => typeof key === "string") : [];
  } catch {
    return [];
  }
}

export function saveNoticePopups(keys: string[]): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(keys.slice(-200)));
  } catch {
    // Private mode or a full store: the popup then shows once per page load.
  }
}

export function forgetNoticePopups(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
