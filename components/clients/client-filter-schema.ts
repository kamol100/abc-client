import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

export type ClientFilterOptions = {
    /** Hidden when the company has one network: the filter would not narrow anything. */
    showNetwork?: boolean;
    /** Packages of the listed clients; the reseller clients report passes its own list. */
    packageApi?: string;
};

export const CLIENT_PACKAGE_FILTER_API = "/dropdown-client-packages";

export const ClientFilterSchema = ({
    showNetwork = true,
    packageApi = CLIENT_PACKAGE_FILTER_API,
}: ClientFilterOptions = {}): FieldConfig[] => {
    return [
        {
            type: "text",
            name: "any",
            placeholder: "client.any_search.placeholder",
            permission: true,
            watchForFilter: true,
        },
        ...(showNetwork
            ? [
                {
                    type: "dropdown",
                    name: "network_id",
                    placeholder: "client.network.placeholder",
                    permission: true,
                    api: "/dropdown-networks",
                } satisfies FieldConfig,
            ]
            : []),
        {
            type: "dropdown",
            name: "package_id",
            placeholder: "client.package.filter_placeholder",
            permission: true,
            api: packageApi,
            isClearable: true,
        },
        {
            type: "dropdown",
            name: "zone_id",
            placeholder: "client.zone.placeholder",
            permission: true,
            api: "/dropdown-zones",
        },
        {
            type: "dropdown",
            name: "billing_type",
            placeholder: "client.billing_type.placeholder",
            permission: true,
            options: [
                { value: "auto", label: "common.auto" },
                { value: "manual", label: "common.manual" },
                { value: "no_invoice_this_month", label: "common.no_invoice_this_month" },
            ],
        },
        {
            type: "dropdown",
            name: "status",
            placeholder: "client.status.placeholder",
            permission: true,
            options: [
                { value: 1, label: "common.active" },
                { value: 0, label: "common.inactive" },
            ],
        },
    ];
};

export default ClientFilterSchema;
