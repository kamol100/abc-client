import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import { INVOICE_PAYMENT_FUNDS_API } from "@/components/invoices/payment-fund-access";

/**
 * Filters of the staff collection list. `any` matches the invoice ID, the note or the
 * collected amount; the dates are each one day of the invoice; the fund is the one the
 * payment was recorded in.
 */
export const DashboardStaffCollectionFilterSchema = (): FieldConfig[] => [
  {
    type: "text",
    name: "any",
    placeholder: "dashboard.staff_collection.filters.any",
    watchForFilter: true,
  },
  {
    type: "date",
    name: "create_date",
    placeholder: "invoice.filter.create_date",
  },
  {
    type: "date",
    name: "due_date",
    placeholder: "invoice.filter.due_date",
  },
  {
    // By permission, like the pay dialog: own fund; plus bKash with invoices.bkash-fund-access;
    // every fund with invoices.change-fund.
    type: "dropdown",
    name: "fund_id",
    placeholder: "dashboard.staff_collection.filters.fund",
    api: INVOICE_PAYMENT_FUNDS_API,
  },
  {
    type: "dropdown",
    name: "client_id",
    placeholder: "invoice.filter.client",
    api: "/dropdown-clients",
  },
  {
    type: "dropdown",
    name: "invoice_type_id",
    placeholder: "invoice.filter.type",
    api: "/dropdown-invoice-types",
  },
];

export default DashboardStaffCollectionFilterSchema;
