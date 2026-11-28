import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

export const BkashPaymentFilterSchema: FieldConfig[] = [
  {
    type: "text",
    name: "search",
    placeholder: "bkash_payment.search",
    watchForFilter: true,
  },
];
