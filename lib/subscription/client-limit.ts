import { apiErrorKey } from "@/lib/helper/helper";

export const CLIENT_LIMIT_CODE = "client_limit_reached";

/** What the limit dialog shows: the API's message key and its numbers (plan, clients, limit, next_limit, next_price). */
export interface ClientLimitNotice {
  messageKey: string;
  message: string | null;
  params: Record<string, unknown>;
}

/**
 * The API refused a new client at the subscriber's client limit. The code comes on the result
 * itself (a client service's answer) or under `error` (the exception's own response).
 */
export function clientLimitNotice(error: unknown): ClientLimitNotice | null {
  if (!error || typeof error !== "object") return null;
  const err = error as { code?: unknown; error?: { code?: unknown } | null };
  const code = err.code ?? err.error?.code;
  if (code !== CLIENT_LIMIT_CODE) return null;

  const keyed = apiErrorKey(error);

  return {
    messageKey: keyed?.key ?? "subscription.limit.reached_contact",
    message: keyed?.message ?? null,
    params: keyed?.params ?? {},
  };
}

const OPEN_SLAB_KEY = "subscription.limit.reached_open";

/**
 * The dialog's sentence: the API's key with its numbers written for reading (1,000, not 1000).
 * When the next slab has no upper limit the API sends no `next_limit`, and the sentence says so
 * instead of leaving a gap.
 */
export function clientLimitMessage(notice: ClientLimitNotice): { key: string; values: Record<string, unknown> } {
  const values: Record<string, unknown> = { ...notice.params };
  for (const name of ["clients", "limit", "next_limit", "next_price"]) {
    const value = values[name];
    if (typeof value === "number") values[name] = value.toLocaleString();
  }
  const open = notice.messageKey === "subscription.limit.reached" && (notice.params.next_limit ?? null) === null;

  return { key: open ? OPEN_SLAB_KEY : notice.messageKey, values };
}

type Listener = (notice: ClientLimitNotice) => void;

const listeners = new Set<Listener>();

/** The one limit dialog (mounted in the dashboard layout) listens here. */
export function onClientLimit(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/**
 * Opens the limit dialog for a refused request. True when it was a limit refusal and a dialog
 * is listening, so the caller shows no toast for it.
 */
export function reportClientLimit(error: unknown): boolean {
  const notice = clientLimitNotice(error);
  if (!notice || listeners.size === 0) return false;
  listeners.forEach((listener) => listener(notice));

  return true;
}
