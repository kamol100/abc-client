import type { FieldConfig } from "@/components/form-builder/types";

export const HotspotZoneFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "search",
        placeholder: "hotspot.zone.filter.search",
        watchForFilter: true,
    },
    {
        type: "dropdown",
        name: "network_id",
        placeholder: "hotspot.zone.network.placeholder",
        api: "/dropdown-networks",
        valueMapping: { idKey: "id", labelKey: "name" },
        isClearable: true,
    },
];

export default HotspotZoneFilterSchema;
