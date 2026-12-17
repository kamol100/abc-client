import ClientFilterSchema, { CLIENT_PACKAGE_FILTER_API, type ClientFilterOptions } from "@/components/clients/client-filter-schema";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

export const ResellerClientFilterSchema = (
    options: Pick<ClientFilterOptions, "showNetwork" | "showLocked"> = {},
): FieldConfig[] => {
    return [
        // Packages of the resellers' clients, not the company's own.
        ...ClientFilterSchema({ ...options, packageApi: `${CLIENT_PACKAGE_FILTER_API}/reseller` }),
        {
            type: "dropdown",
            name: "reseller_id",
            placeholder: "client.reseller.all",
            permission: true,
            api: "/dropdown-resellers/company",
            isClearable: true,
        },
    ];
};

export default ResellerClientFilterSchema;
