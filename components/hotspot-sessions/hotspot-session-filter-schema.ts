import type { FieldConfig } from "@/components/form-builder/types";
import { HOTSPOT_SESSION_STATES } from "@/components/hotspot-sessions/hotspot-session-type";

export const HotspotSessionFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "search",
        placeholder: "hotspot.session.filter.search",
        watchForFilter: true,
    },
    {
        type: "dropdown",
        name: "zone_id",
        placeholder: "hotspot.session.filter.zone",
        api: "/hotspot-sessions/zones",
        valueMapping: { idKey: "id", labelKey: "name" },
        isClearable: true,
    },
    {
        type: "dropdown",
        name: "status",
        placeholder: "hotspot.session.filter.status",
        options: HOTSPOT_SESSION_STATES.map((state) => ({ value: state, label: `hotspot.session.state.${state}` })),
        isClearable: true,
        isSearchable: false,
    },
];

export default HotspotSessionFilterSchema;
