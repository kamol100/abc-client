import type { FieldConfig } from "@/components/form-builder/types";

/** The bill list's filter: client name, phone or PPPoE username. The invoice date is shared, beside the tabs. */
export const InvoiceDueZoneBillFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "any",
        placeholder: "invoice_due_zone.filters.search",
        watchForFilter: true,
    },
];
