import type { FieldConfig } from "@/components/form-builder/types";

/** The zone table's filter: invoice date. It applies to the bill list too. */
export const InvoiceDueZoneFilterSchema = (): FieldConfig[] => [
    {
        type: "dateRange",
        name: "create_date",
        placeholder: "invoice_due_zone.filters.create_date",
        closeOnSelectDate: false,
    },
];

/** The bill list's filter: client name, phone or PPPoE username. */
export const InvoiceDueZoneBillFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "any",
        placeholder: "invoice_due_zone.filters.search",
        watchForFilter: true,
    },
];
