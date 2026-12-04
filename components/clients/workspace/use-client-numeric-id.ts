"use client";

import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

/** Shape of `GET /dropdown-clients?uuid=` (ClientController::dropdownList). */
type ClientLookup = {
    id: number;
    /** The advance the client holds in the wallet. */
    wallet_balance?: number | string | null;
};

/**
 * The client view knows the client by uuid; the invoice and stock-out forms need the numeric id.
 * Same request and cache entry as the "create invoice" dialog.
 */
export function useClientNumericId(clientUuid: string, enabled: boolean) {
    const { data, isLoading, isError } = useApiQuery<ApiResponse<ClientLookup | null>>({
        queryKey: ["clients", "invoice-lookup", clientUuid],
        url: "dropdown-clients",
        params: { uuid: clientUuid },
        pagination: false,
        enabled: enabled && !!clientUuid,
        staleTime: 5 * 60 * 1000,
    });
    const lookup = data?.data ?? null;

    return {
        numericId: lookup?.id ? Number(lookup.id) : undefined,
        walletBalance: lookup?.wallet_balance,
        // Not asked yet counts as loading: the dialog shows its skeleton, not an error.
        isLoading: isLoading || (!isError && !data),
        isError,
    };
}
