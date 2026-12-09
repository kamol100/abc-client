/**
 * Preferences kept in this browser (hidden columns, table width) belong to one signed-in
 * account. Two people on the same browser, or an admin signed in as someone else, each
 * keep their own: the key carries the account.
 */

type AccountId = string | number | null | undefined;

/** The key of one account's copy of a preference. */
export function accountStorageKey(base: string, accountId: AccountId): string {
  return `${base}:account:${accountId}`;
}

/**
 * Reads one account's preference. An account that has none yet starts from the value this
 * browser held before preferences were per account (the bare key), so nobody loses a setup.
 * Without an account (a page outside the signed-in app) the bare key is the preference.
 */
export function readAccountStorage(base: string, accountId: AccountId): string | null {
  if (typeof window === "undefined") return null;
  try {
    if (accountId === null || accountId === undefined || accountId === "") {
      return window.localStorage.getItem(base);
    }
    return window.localStorage.getItem(accountStorageKey(base, accountId)) ?? window.localStorage.getItem(base);
  } catch {
    // Private mode can reject reads.
    return null;
  }
}

/** Saves one account's preference; the bare key when there is no account. */
export function writeAccountStorage(base: string, accountId: AccountId, value: string): void {
  if (typeof window === "undefined") return;
  const hasAccount = accountId !== null && accountId !== undefined && accountId !== "";
  try {
    window.localStorage.setItem(hasAccount ? accountStorageKey(base, accountId) : base, value);
  } catch {
    // Ignore quota and private-mode failures: the in-memory state still updates.
  }
}
