"use client";

import useApiQuery from "@/hooks/use-api-query";

type NetworkDropdownResponse = { data?: unknown[] };

/**
 * True when the user can see more than one network. While the list loads it is false,
 * so a single-network company never sees the network filter appear and vanish.
 */
export function useHasManyNetworks(): boolean {
    const { data } = useApiQuery<NetworkDropdownResponse>({
        queryKey: ["dropdown-networks-count"],
        url: "dropdown-networks",
        pagination: false,
        staleTime: 5 * 60 * 1000,
    });

    return Array.isArray(data?.data) && data.data.length > 1;
}

export default useHasManyNetworks;
