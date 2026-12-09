import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

export type ClientFilterOptions = {
    /** Hidden when the company has one network: the filter would not narrow anything. */
    showNetwork?: boolean;
    /** Packages of the listed clients; the reseller clients report passes its own list. */
    packageApi?: string;
    /**
     * The review filter of the client list: clients whose phone number another client has too,
     * without the two being linked. Not for the archived list or a report.
     */
    showSharedPhone?: boolean;
};

export const CLIENT_PACKAGE_FILTER_API = "/dropdown-client-packages";

export const ClientFilterSchema = ({
    showNetwork = true,
    packageApi = CLIENT_PACKAGE_FILTER_API,
    showSharedPhone = false,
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
        ...(showSharedPhone
            ? [
                {
                    type: "dropdown",
                    name: "shared_phone",
                    placeholder: "client.shared_phone.placeholder",
                    permission: true,
                    isClearable: true,
                    // One choice: the list then shows the clients to review, same numbers together.
                    options: [{ value: 1, label: "client.shared_phone.not_linked" }],
                } satisfies FieldConfig,
            ]
            : []),
    ];
};

export default ClientFilterSchema;
