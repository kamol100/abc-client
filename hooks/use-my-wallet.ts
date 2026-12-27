"use client";

import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import {
  MyWalletBalance,
  MyWalletBalanceSchema,
} from "@/components/wallets/wallet-type";

type UseMyWalletOptions = {
  /** Fetch the balance again every this many milliseconds, while the tab is visible. */
  refreshEveryMs?: number;
};

export function useMyWallet(enabled = true, { refreshEveryMs }: UseMyWalletOptions = {}) {
  const query = useApiQuery<ApiResponse<MyWalletBalance>>({
    queryKey: ["my-wallet"],
    url: "my-wallet",
    pagination: false,
    enabled,
    // A hidden tab does not poll; coming back to it fetches at once.
    refetchInterval: refreshEveryMs ?? false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: Boolean(refreshEveryMs),
    staleTime: refreshEveryMs,
  });

  const parsed = MyWalletBalanceSchema.safeParse(query.data?.data);

  return {
    ...query,
    wallet: parsed.success ? parsed.data : null,
    /** Account balance. */
    balance: parsed.success ? parsed.data.balance : 0,
    /** Pays for SMS only. */
    smsBalance: parsed.success ? parsed.data.sms_balance : 0,
  };
}
