import { z } from "zod";

const NumberLikeSchema = z.preprocess(
  (value) => (value === null || value === undefined || value === "" ? 0 : value),
  z.coerce.number(),
);

const NullableStringSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined || value === "") return null;
    return String(value);
  },
  z.string().nullable(),
);

export const DashboardDateFilterValues = [
  "all",
  "this_month",
  "last_month",
  "this_week",
  "last_week",
  "last_15_days",
  "today",
  "this_year",
  "last_year",
] as const;

export type DashboardDateFilter = (typeof DashboardDateFilterValues)[number];

export const DashboardClientCountSchema = z
  .object({
    total_clients: NumberLikeSchema,
    active_clients: NumberLikeSchema,
    inactive_clients: NumberLikeSchema,
    new_clients_this_month: NumberLikeSchema.optional().default(0),
    new_clients: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardResellerCountSchema = z
  .object({
    total_resellers: NumberLikeSchema,
    total_reseller_clients: NumberLikeSchema,
    active_resellers: NumberLikeSchema,
    inactive_resellers: NumberLikeSchema,
    active_clients: NumberLikeSchema,
    inactive_clients: NumberLikeSchema,
    new_resellers_this_month: NumberLikeSchema.optional().default(0),
    new_clients_this_month: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardGraphSeriesSchema = z
  .object({
    name: z.string(),
    data: z.array(NumberLikeSchema).default([]),
    color: z.string().nullable().optional(),
  })
  .passthrough();

export const DashboardGraphSchema = z
  .object({
    months: z.array(z.string()).default([]),
    series: z.array(DashboardGraphSeriesSchema).default([]),
  })
  .passthrough();

export const DashboardTopDueInvoiceZoneSchema = z
  .object({
    id: NumberLikeSchema,
    name: NullableStringSchema.optional().default(null),
  })
  .passthrough();

export const DashboardTopDueInvoiceClientSchema = z
  .object({
    name: NullableStringSchema.optional().default(null),
    zone: DashboardTopDueInvoiceZoneSchema.nullable().optional(),
  })
  .passthrough();

export const DashboardTopDueInvoiceSchema = z
  .object({
    trackID: NullableStringSchema.optional().default(null),
    total_amount: NumberLikeSchema,
    due_date: NullableStringSchema.optional().default(null),
    status: NullableStringSchema.optional().default(null),
    client: DashboardTopDueInvoiceClientSchema.nullable().optional(),
  })
  .passthrough();

export const DashboardTopDueInvoiceListSchema = z
  .array(DashboardTopDueInvoiceSchema)
  .default([]);

export const DashboardTopDueInvoiceResponseSchema = z
  .object({
    total_amount: NumberLikeSchema.optional().default(0),
    top_due_invoices: DashboardTopDueInvoiceListSchema,
  })
  .passthrough();

export const DashboardZoneWiseTopInvoiceDueItemSchema = z
  .object({
    zone: NullableStringSchema.optional().default(null),
    total_due_amount: NumberLikeSchema,
  })
  .passthrough();

export const DashboardZoneWiseTopInvoiceDueSchema = z
  .object({
    total_amount: NumberLikeSchema.optional().default(0),
    zone_wise_due: z.array(DashboardZoneWiseTopInvoiceDueItemSchema).default([]),
  })
  .passthrough();

export const DashboardInvoiceSummarySchema = z
  .object({
    total_invoice_amount: NumberLikeSchema.optional().default(0),
    this_month_invoice_amount: NumberLikeSchema.optional().default(0),
    last_month_invoice_amount: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardInvoicePaidSummarySchema = z
  .object({
    total_paid_amount: NumberLikeSchema.optional().default(0),
    today_paid_amount: NumberLikeSchema.optional().default(0),
    this_month_paid_amount: NumberLikeSchema.optional().default(0),
    last_month_paid_amount: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardStaffInvoiceCollectionSchema = z
  .object({
    staff_name: NullableStringSchema.optional().default(null),
    today_amount: NumberLikeSchema.optional().default(0),
    this_month_amount: NumberLikeSchema.optional().default(0),
    last_month_amount: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

/** Money resellers paid into their wallets (own bKash or a company recharge), before commission. */
export const DashboardResellerCollectionSchema = z
  .object({
    total_amount: NumberLikeSchema.optional().default(0),
    today_amount: NumberLikeSchema.optional().default(0),
    this_month_amount: NumberLikeSchema.optional().default(0),
    last_month_amount: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardExpenseSummarySchema = z
  .object({
    total_expense_amount: NumberLikeSchema.optional().default(0),
    today_expense_amount: NumberLikeSchema.optional().default(0),
    this_month_expense_amount: NumberLikeSchema.optional().default(0),
    last_month_expense_amount: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardFundSummarySchema = z
  .object({
    total_fund_amount: NumberLikeSchema.optional().default(0),
    total_cash_amount: NumberLikeSchema.optional().default(0),
    total_bkash_amount: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardTicketSummarySchema = z
  .object({
    total_open_ticket: NumberLikeSchema.optional().default(0),
    total_in_progress_ticket: NumberLikeSchema.optional().default(0),
    total_resolve_ticket: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const DashboardProductStockCategorySchema = z
  .object({
    category_name: z.string(),
    total_remaining_stock: NumberLikeSchema,
    total_stock_out: NumberLikeSchema,
  })
  .passthrough();

export const DashboardProductStockSummarySchema = z
  .object({
    categories: z.array(DashboardProductStockCategorySchema).default([]),
    total_remaining_stock: NumberLikeSchema.optional().default(0),
    total_stock_out: NumberLikeSchema.optional().default(0),
  })
  .passthrough();

export const ProductCategoryDropdownItemSchema = z
  .object({
    id: NumberLikeSchema,
    name: z.string(),
    sid: z.string().nullable().optional(),
  })
  .passthrough();

export type DashboardClientCount = z.infer<typeof DashboardClientCountSchema>;
export type DashboardResellerCount = z.infer<typeof DashboardResellerCountSchema>;
export type DashboardGraph = z.infer<typeof DashboardGraphSchema>;
export type DashboardGraphSeries = z.infer<typeof DashboardGraphSeriesSchema>;
export type DashboardTopDueInvoice = z.infer<typeof DashboardTopDueInvoiceSchema>;
export type DashboardTopDueInvoiceClient = z.infer<typeof DashboardTopDueInvoiceClientSchema>;
export type DashboardTopDueInvoiceZone = z.infer<typeof DashboardTopDueInvoiceZoneSchema>;
export type DashboardTopDueInvoiceResponse = z.infer<typeof DashboardTopDueInvoiceResponseSchema>;
export type DashboardZoneWiseTopInvoiceDueItem = z.infer<typeof DashboardZoneWiseTopInvoiceDueItemSchema>;
export type DashboardZoneWiseTopInvoiceDue = z.infer<typeof DashboardZoneWiseTopInvoiceDueSchema>;
export type DashboardInvoiceSummary = z.infer<typeof DashboardInvoiceSummarySchema>;
export type DashboardInvoiceDueSummary = DashboardInvoiceSummary;
export type DashboardInvoicePaidSummary = z.infer<typeof DashboardInvoicePaidSummarySchema>;
export type DashboardStaffInvoiceCollection = z.infer<typeof DashboardStaffInvoiceCollectionSchema>;
export type DashboardResellerCollection = z.infer<typeof DashboardResellerCollectionSchema>;

export function hasStaffInvoiceCollection(
  data: Pick<DashboardStaffInvoiceCollection, "today_amount" | "this_month_amount" | "last_month_amount">,
): boolean {
  return data.today_amount > 0 || data.this_month_amount > 0 || data.last_month_amount > 0;
}
/** The lines of the staff collection card. Each opens the collections of that period. */
export type DashboardStaffCollectionPeriod = "today" | "this_month" | "last_month";

/** One collection (payment) of the logged-in staff, with the invoice it paid. */
export type DashboardStaffCollectionDetail = {
  id: string;
  pid?: string | null;
  payment_date?: string | null;
  amount: number | string;
  note?: string | null;
  client?: { id: number; uuid?: string | null; name: string; pppoe_username?: string | null } | null;
  invoice?: {
    id: number;
    trackID?: string | null;
    create_date?: string | null;
    due_date?: string | null;
    invoice_type?: { id: number; name: string } | null;
  } | null;
  /** Only on the invoice paid list, where every staff's collections are shown. */
  collected_by?: { id: number; name: string } | null;
};

/** The lines of the invoice and invoice due cards. */
export type DashboardMonthPeriod = "this_month" | "last_month";

/** One invoice behind the invoice or invoice due card. */
export type DashboardInvoiceDetail = {
  id: string;
  trackID?: string | null;
  create_date?: string | null;
  due_date?: string | null;
  status?: string | null;
  amount: number | string;
  amount_paid?: number | string | null;
  /** What is still to collect on it. The invoice due card list adds these up. */
  due?: number | string | null;
  client?: DashboardStaffCollectionDetail["client"];
  invoice_type?: { id: number; name: string } | null;
};

/** One reseller wallet recharge behind the reseller collection card. */
export type DashboardResellerCollectionDetail = {
  id: string;
  pid?: string | null;
  payment_date?: string | null;
  amount: number | string;
  note?: string | null;
  reference?: string | null;
  reseller?: { id: number; uuid?: string | null; name: string } | null;
  fund?: { id: number; name: string } | null;
};
export type DashboardExpenseSummary = z.infer<typeof DashboardExpenseSummarySchema>;
export type DashboardFundSummary = z.infer<typeof DashboardFundSummarySchema>;
export type DashboardProductStockCategory = z.infer<typeof DashboardProductStockCategorySchema>;
export type DashboardProductStockSummary = z.infer<typeof DashboardProductStockSummarySchema>;
export type ProductCategoryDropdownItem = z.infer<typeof ProductCategoryDropdownItemSchema>;
export type DashboardTicketSummary = z.infer<typeof DashboardTicketSummarySchema>;
