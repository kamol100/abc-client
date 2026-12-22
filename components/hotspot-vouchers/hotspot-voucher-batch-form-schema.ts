import { createElement } from "react";
import type { TFunction } from "i18next";
import type { FieldConfig } from "@/components/form-builder/types";
import HotspotVoucherBatchSummary from "@/components/hotspot-vouchers/hotspot-voucher-batch-summary";
import { HOTSPOT_CODE_STYLES } from "@/components/hotspot-vouchers/hotspot-voucher-type";

/**
 * The "Make vouchers" form. The packages come from the chosen zone. A reseller's staff do not
 * choose who holds the cards: the reseller answers for its own.
 */
export const HotspotVoucherBatchFormFieldSchema = (t: TFunction, isReseller: boolean): FieldConfig[] => [
    {
        type: "dropdown",
        name: "zone_id",
        label: { labelText: "hotspot.voucher.batch.zone.label", mandatory: true },
        placeholder: "hotspot.voucher.batch.zone.placeholder",
        api: "/hotspot-vouchers/zones",
        valueMapping: { idKey: "id", labelKey: "name" },
    },
    {
        type: "dropdown",
        name: "package_id",
        label: { labelText: "hotspot.voucher.batch.package.label", mandatory: true },
        placeholder: "hotspot.voucher.batch.package.placeholder",
        dependsOn: {
            field: "zone_id",
            buildApi: (zoneId) => `/hotspot-vouchers/zones/${zoneId}/packages`,
        },
        valueMapping: {
            idKey: "id",
            labelKey: "name",
            formatLabel: (record) => t("hotspot.voucher.batch.package.option", { name: String(record.name), price: Number(record.price) }),
        },
    },
    {
        type: "number",
        name: "quantity",
        label: { labelText: "hotspot.voucher.batch.quantity.label", mandatory: true },
    },
    {
        type: "dropdown",
        name: "code_style",
        label: { labelText: "hotspot.voucher.batch.code_style.label", mandatory: true },
        options: HOTSPOT_CODE_STYLES.map((style) => ({ value: style, label: `hotspot.voucher.batch.code_style.${style}` })),
        isSearchable: false,
        isClearable: false,
    },
    {
        type: "dropdown",
        name: "holder_id",
        label: { labelText: "hotspot.voucher.batch.holder.label", tooltip: "hotspot.voucher.batch.holder.tooltip" },
        placeholder: "hotspot.voucher.batch.holder.placeholder",
        api: "/hotspot-vouchers/holders",
        valueMapping: { idKey: "id", labelKey: "name" },
        isClearable: true,
        className: "col-span-full",
        permission: !isReseller,
    },
    {
        type: "custom",
        name: "batch_summary",
        className: "col-span-full",
        render: () => createElement(HotspotVoucherBatchSummary),
    },
];

export default HotspotVoucherBatchFormFieldSchema;
