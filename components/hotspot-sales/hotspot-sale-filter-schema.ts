import type { FieldConfig } from "@/components/form-builder/types";
import { HOTSPOT_VOUCHER_CHANNELS } from "@/components/hotspot-vouchers/hotspot-voucher-type";

export const HotspotSaleFilterSchema = (): FieldConfig[] => [
    {
        type: "dateRange",
        name: "sold_date",
        placeholder: "hotspot.sale.filter.sold_date",
    },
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
        name: "channel",
        placeholder: "hotspot.sale.filter.channel",
        options: HOTSPOT_VOUCHER_CHANNELS.map((channel) => ({ value: channel, label: `hotspot.voucher.channel.${channel}` })),
        isClearable: true,
        isSearchable: false,
    },
];

export default HotspotSaleFilterSchema;
