import type { HotspotCardPackage } from "@/components/hotspot-vouchers/hotspot-voucher-type";
import type { HotspotZoneState } from "@/components/hotspot-zones/hotspot-zone-type";

/** A package as its seller reads it: what the customer pays, what the seller pays the company, what is left. */
export type HotspotOwnerPackage = HotspotCardPackage & {
    /** 0 in a zone the company sells in itself. */
    cost: number;
    profit: number;
};

export type HotspotOwnerZone = {
    id: string;
    name: string;
    wifi_name: string | null;
    state: HotspotZoneState;
    online_sale: boolean;
    /** Why the router gave no answer at the last reading; null while it answers. */
    router_error: string | null;
    unused: number;
    online: number;
    sold_today: number;
    amount_today: number;
    profit_today: number;
    packages: HotspotOwnerPackage[];
};

/** "My hotspot": the zones the signed-in side sells in, what it has and what it sold today. */
export type HotspotOwnerOverview = {
    /** The reseller's wallet, which pays for its vouchers; null for the company's staff. */
    /** Its account balance: cards are never paid from the SMS balance. */
    wallet: { balance: number } | null;
    totals: { unused: number; online: number; sold_today: number; amount_today: number; profit_today: number };
    zones: HotspotOwnerZone[];
};
