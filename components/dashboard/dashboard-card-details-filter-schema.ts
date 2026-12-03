import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

/** Filters of the invoice and invoice due lists. `any` matches the invoice ID or the amount. */
export const DashboardInvoiceDetailFilterSchema = (): FieldConfig[] => [
  {
    type: "text",
    name: "any",
    placeholder: "dashboard.card_details.filters.invoice_any",
    watchForFilter: true,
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

/** Filters of the reseller collection list. `any` matches the note, reference, payment ID or amount. */
export const DashboardResellerCollectionDetailFilterSchema = (): FieldConfig[] => [
  {
    type: "text",
    name: "any",
    placeholder: "dashboard.card_details.filters.reseller_any",
    watchForFilter: true,
  },
  {
    type: "dropdown",
    name: "reseller_id",
    placeholder: "dashboard.card_details.reseller",
    api: "/dropdown-resellers/company",
    isClearable: true,
  },
];
