import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

export type ClientFilterOptions = {
    /** Hidden when the company has one network: the filter would not narrow anything. */
    showNetwork?: boolean;
    /** Packages of the listed clients; the reseller clients report passes its own list. */
    packageApi?: string;
    /**
     * Adds "Same number, not linked" to the quick filter: clients whose phone number another
     * client has too, without the two being linked. Not for the archived list or a report.
     */
    showSharedPhone?: boolean;
    /** Adds "Locked" to the quick filter. Only Admins see locked clients, so only they get it. */
    showLocked?: boolean;
};

/**
 * The quick filter's choices, in the order shown. Each value is a key the API's
 * QuickFilter knows; the label is client.quick_filter.options.<key>.
 */
export const QUICK_FILTER_KEYS = [
    "billing_auto",
    "billing_manual",
    "no_invoice_this_month",
    "invoice_due",
    "invoice_paid",
    "expired_active",
    "wallet_advance",
    "due_sms_sent",
    "no_onu",
    "linked",
    "locked",
    "shared_phone_unlinked",
] as const;

export type QuickFilterKey = (typeof QUICK_FILTER_KEYS)[number];

const quickFilterOptions = ({ showSharedPhone, showLocked }: Pick<ClientFilterOptions, "showSharedPhone" | "showLocked">) =>
    QUICK_FILTER_KEYS.filter(
        (key) => (key !== "shared_phone_unlinked" || showSharedPhone) && (key !== "locked" || showLocked),
    ).map((key) => ({ value: key, label: `client.quick_filter.options.${key}` }));

export const CLIENT_PACKAGE_FILTER_API = "/dropdown-client-packages";

export const ClientFilterSchema = ({
    showNetwork = true,
    packageApi = CLIENT_PACKAGE_FILTER_API,
    showSharedPhone = false,
    showLocked = false,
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
            // One ready-made question at a time ("show only the clients who …"); it replaced the
            // billing type and shared phone filters, which are now two of its choices.
            type: "dropdown",
            name: "quick_filter",
            placeholder: "client.quick_filter.placeholder",
            permission: true,
            isClearable: true,
            options: quickFilterOptions({ showSharedPhone, showLocked }),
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
