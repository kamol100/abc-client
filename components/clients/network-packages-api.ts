/**
 * The caller's own packages (`GET /dropdown-network-packages/{network}`), on one network when it
 * is known. A client is always on one of its network's packages: the API refuses another one.
 */
export function networkPackagesApi(networkId: number | string | null | undefined): string {
    return networkId === null || networkId === undefined || networkId === ""
        ? "/dropdown-network-packages"
        : `/dropdown-network-packages/${encodeURIComponent(String(networkId))}`;
}
