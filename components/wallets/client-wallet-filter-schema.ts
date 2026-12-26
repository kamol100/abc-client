import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

/** Client wallets list filters. Names match the API query parameters. */
export const ClientWalletFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "note",
        placeholder: "wallet.note_filter_placeholder",
        watchForFilter: true,
    },
    {
        type: "dropdown",
        name: "client_id",
        placeholder: "wallet.client.label",
        api: "/dropdown-clients",
        valueMapping: { idKey: "id", labelKey: "name" },
    },
];

export default ClientWalletFilterSchema;
