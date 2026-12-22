import type { FieldConfig } from "@/components/form-builder/types";
import { VALIDITY_UNITS } from "@/components/hotspot-packages/hotspot-package-type";

/**
 * The package form, in the units staff think in: Mbps, days / hours / minutes and GB.
 * The zone list shows only while the package is not sold in every zone.
 */
export const HotspotPackageFormFieldSchema = (): FieldConfig[] => [
    {
        type: "text",
        name: "name",
        label: { labelText: "hotspot.package.name.label", mandatory: true },
        placeholder: "hotspot.package.name.placeholder",
        className: "col-span-full",
    },
    {
        type: "number",
        name: "download_mbps",
        label: { labelText: "hotspot.package.download.label", mandatory: true },
        placeholder: "hotspot.package.download.placeholder",
        step: "any",
    },
    {
        type: "number",
        name: "upload_mbps",
        label: { labelText: "hotspot.package.upload.label", mandatory: true },
        placeholder: "hotspot.package.upload.placeholder",
        step: "any",
    },
    {
        type: "number",
        name: "validity_value",
        label: { labelText: "hotspot.package.validity.label", mandatory: true, tooltip: "hotspot.package.validity.tooltip" },
        placeholder: "hotspot.package.validity.placeholder",
    },
    {
        type: "dropdown",
        name: "validity_unit",
        label: { labelText: "hotspot.package.validity_unit.label", mandatory: true },
        options: VALIDITY_UNITS.map((unit) => ({ value: unit, label: `hotspot.package.validity_unit.${unit}` })),
        isSearchable: false,
        isClearable: false,
    },
    {
        type: "number",
        name: "data_limit_gb",
        label: { labelText: "hotspot.package.data_limit.label" },
        placeholder: "hotspot.package.data_limit.placeholder",
        step: "any",
    },
    {
        type: "number",
        name: "devices",
        label: { labelText: "hotspot.package.devices.label", mandatory: true },
    },
    {
        type: "number",
        name: "price",
        label: { labelText: "hotspot.package.price.label", mandatory: true, tooltip: "hotspot.package.price.tooltip" },
    },
    {
        type: "number",
        name: "reseller_price",
        label: { labelText: "hotspot.package.reseller_price.label", mandatory: true, tooltip: "hotspot.package.reseller_price.tooltip" },
    },
    {
        type: "switch",
        name: "all_zones",
        label: { labelText: "hotspot.package.all_zones.label" },
    },
    {
        type: "switch",
        name: "status",
        label: { labelText: "hotspot.package.status.label" },
    },
    {
        type: "dropdown",
        name: "zone_ids",
        label: { labelText: "hotspot.package.zones.label", mandatory: true },
        placeholder: "hotspot.package.zones.placeholder",
        api: "/dropdown-hotspot-zones",
        isMulti: true,
        valueKey: "zones",
        valueMapping: { idKey: "id", labelKey: "name" },
        className: "col-span-full",
        visibleWhen: { field: "all_zones", equals: false },
    },
];

export default HotspotPackageFormFieldSchema;
