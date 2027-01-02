import { networkPackagesApi } from "@/components/clients/network-packages-api";

/**
 * The package list of one reseller (`GET /dropdown-network-packages?reseller=`), for company
 * staff who move a client to that reseller: the client then goes on one of its packages, never
 * on a company package. On one network when the client's network is known.
 */
export function resellerPackagesApi(resellerId: number | string, networkId?: number | string | null): string {
    return `${networkPackagesApi(networkId)}?reseller=${encodeURIComponent(String(resellerId))}`;
}
