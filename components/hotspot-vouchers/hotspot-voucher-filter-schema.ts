import type { FieldConfig } from "@/components/form-builder/types";
import { HOTSPOT_VOUCHER_STATUSES } from "@/components/hotspot-vouchers/hotspot-voucher-type";

export const HotspotVoucherFilterSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "search",
        placeholder: "hotspot.voucher.filter.search",
        watchForFilter: true,
    },
    {
        type: "dropdown",
        name: "zone_id",
        placeholder: "hotspot.voucher.filter.zone",
        api: "/dropdown-hotspot-zones",
        valueMapping: { idKey: "id", labelKey: "name" },
        isClearable: true,
    },
    {
        type: "dropdown",
        name: "status",
        placeholder: "hotspot.voucher.filter.status",
        options: HOTSPOT_VOUCHER_STATUSES.map((status) => ({ value: status, label: `hotspot.voucher.status.${status}` })),
        isClearable: true,
        isSearchable: false,
    },
];

export default HotspotVoucherFilterSchema;
