"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Confirmations in flight or finished, by key. A page is mounted more than once for the same
 * return (React's development double mount, a remount under Suspense), and every mount must
 * share one call: the gateway's answer is asked for once and each mount gets it.
 */
const confirmations = new Map<string, Promise<unknown>>();

/** Runs `run` once per key. A failed run is forgotten, so the payer's reload can try again. */
export function confirmOnce<T>(key: string, run: () => Promise<T>): Promise<T> {
  const existing = confirmations.get(key);
  if (existing) return existing as Promise<T>;

  const pending = run().catch((error: unknown) => {
    confirmations.delete(key);
    throw error;
  });
  confirmations.set(key, pending);
  return pending;
}

type PaymentReturnOptions<T> = {
  /** Unique for the payment and the screen, e.g. `subscription:${paymentID}`; null when there is nothing to confirm. */
  confirmKey: string | null;
  /** Asks the API to confirm and record the payment. Rejects when it is not paid. */
  confirm: () => Promise<T>;
  onSuccess: (data: T) => void;
  onError: (error: unknown) => void;
};

/**
 * The payer is back from the payment gateway: confirm the payment once and report the result.
 *
 * This is not a `useMutation` on purpose. A mutation started in a mount effect loses its
 * observer when React remounts the component in development, and its `isPending` then never
 * ends, which left "Confirming your payment…" on the page after the payment was recorded.
 *
 * @returns true while the confirmation is running
 */
export function usePaymentReturn<T>({ confirmKey, confirm, onSuccess, onError }: PaymentReturnOptions<T>): boolean {
  const [confirming, setConfirming] = useState(false);
  // The latest callbacks, without making them a reason to confirm again.
  const handlers = useRef({ confirm, onSuccess, onError });
  useEffect(() => {
    handlers.current = { confirm, onSuccess, onError };
  });

  useEffect(() => {
    if (!confirmKey) return;

    let active = true;
    setConfirming(true);
    confirmOnce(confirmKey, () => handlers.current.confirm())
      .then(
        (data) => {
          if (active) handlers.current.onSuccess(data);
        },
        (error: unknown) => {
          if (active) handlers.current.onError(error);
        },
      )
      .finally(() => {
        if (active) setConfirming(false);
      });

    return () => {
      active = false;
    };
  }, [confirmKey]);

  return confirming;
}
