import { z } from "zod";

/** How the Sales page shows the sales: added up by zone, package or day, or one by one. */
export const HOTSPOT_SALE_VIEWS = ["zone", "package", "day", "sales"] as const;
export type HotspotSaleView = (typeof HOTSPOT_SALE_VIEWS)[number];

/** The sums of the listed sales. In a reseller's zone the company gets the reseller's cost and the owner keeps the rest. */
export type HotspotSaleTotals = {
    count: number;
    amount: number;
    company_income: number;
    owner_profit: number;
};

/** One line of a summary: a zone, a package or a day. */
export type HotspotSaleSummaryRow = {
    key: string;
    /** The zone's or package's name, or the day (YYYY-MM-DD). */
    label: string;
    /** The reseller who sells in the zone; null for a company zone, and in the other summaries. */
    owner: string | null;
    vouchers: number;
    /** What cards and staff sales brought. */
    hand: number;
    /** What bKash brought. */
    online: number;
    amount: number;
    company_income: number;
    owner_profit: number;
};

export type HotspotSaleSummary = {
    by: Exclude<HotspotSaleView, "sales">;
    rows: HotspotSaleSummaryRow[];
    totals: HotspotSaleTotals;
};

/** Money of sold cards that a staff member still has in hand. */
export type HotspotSaleInHand = {
    holder: { id: number; name: string } | null;
    vouchers: number;
    amount: number;
    /** The signed-in staff member holds these cards. */
    mine: boolean;
};

export const HotspotSellFormSchema = z.object({
    zone_id: z.string({ required_error: "hotspot.voucher.batch.zone.errors.required" }).min(1, { message: "hotspot.voucher.batch.zone.errors.required" }),
    package_id: z.string({ required_error: "hotspot.voucher.batch.package.errors.required" }).min(1, { message: "hotspot.voucher.batch.package.errors.required" }),
    phone: z.string().trim().max(32).optional().nullable(),
});
