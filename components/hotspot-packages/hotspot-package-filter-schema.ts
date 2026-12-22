import type { FieldConfig } from "@/components/form-builder/types";

export const HotspotPackageFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "search",
        placeholder: "hotspot.package.filter.search",
        watchForFilter: true,
    },
    {
        type: "dropdown",
        name: "zone_id",
        placeholder: "hotspot.package.filter.zone",
        api: "/dropdown-hotspot-zones",
        valueMapping: { idKey: "id", labelKey: "name" },
        isClearable: true,
    },
    {
        type: "dropdown",
        name: "status",
        placeholder: "hotspot.package.filter.status",
        options: [
            { value: "1", label: "hotspot.package.state.on_sale" },
            { value: "0", label: "hotspot.package.state.off" },
        ],
        isClearable: true,
        isSearchable: false,
    },
];

export default HotspotPackageFilterSchema;
