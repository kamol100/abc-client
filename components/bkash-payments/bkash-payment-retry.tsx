"use client";

import useApiMutation from "@/hooks/use-api-mutation";

/**
 * Records a payment bKash has received but the books do not show yet.
 * The API only asks bKash how the payment stands; it never charges again.
 */
export function useBkashPaymentRetry(id: string) {
  const retry = useApiMutation<unknown, Record<string, never>>({
    url: `bkash-payments/${id}/retry`,
    successMessage: "bkash_payment.retry_success",
    invalidateKeys: "bkash-payments",
  });

  return {
    retry: () => retry.mutate({}),
    isPending: retry.isPending,
  };
}
