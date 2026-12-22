import { createElement } from "react";
import type { TFunction } from "i18next";
import type { FieldConfig } from "@/components/form-builder/types";
import HotspotRouterCheck from "@/components/hotspot-zones/hotspot-router-check";

/**
 * The zone form. On edit the router, the interface and the address range are shown and cannot
 * be changed: a zone is moved by deleting it and adding it again.
 */
export const HotspotZoneFormFieldSchema = (mode: "create" | "edit", t: TFunction, zoneId?: string): FieldConfig[] => {
    const editing = mode === "edit";

    return [
        {
            type: "text",
            name: "name",
            label: { labelText: "hotspot.zone.name.label", mandatory: true },
            placeholder: "hotspot.zone.name.placeholder",
        },
        {
            type: "text",
            name: "address",
            label: { labelText: "hotspot.zone.address.label" },
            placeholder: "hotspot.zone.address.placeholder",
        },
        {
            type: "dropdown",
            name: "network_id",
            label: { labelText: "hotspot.zone.network.label", mandatory: !editing },
            placeholder: "hotspot.zone.network.placeholder",
            api: "/dropdown-networks",
            valueMapping: { idKey: "id", labelKey: "name" },
            disabled: editing,
        },
        editing
            ? {
                type: "text",
                name: "interface",
                label: { labelText: "hotspot.zone.interface.label", tooltip: "hotspot.zone.interface.tooltip" },
                disabled: true,
            }
            : {
                type: "dropdown",
                name: "interface",
                label: { labelText: "hotspot.zone.interface.label", tooltip: "hotspot.zone.interface.tooltip", mandatory: true },
                placeholder: "hotspot.zone.interface.placeholder",
                dependsOn: {
                    field: "network_id",
                    buildApi: (networkId) => `/hotspot-zones/router-interfaces/${networkId}`,
                },
                valueMapping: {
                    idKey: "name",
                    labelKey: "name",
                    // An interface something else uses says so; the API refuses it on save.
                    formatLabel: (record) =>
                        typeof record.taken === "string"
                            ? t("hotspot.zone.interface.option_taken", {
                                name: String(record.name),
                                by: t(`hotspot.zone.interface.taken.${record.taken}`),
                            })
                            : null,
                },
            },
        {
            type: "text",
            name: "address_range",
            label: { labelText: "hotspot.zone.address_range.label", tooltip: "hotspot.zone.address_range.tooltip", mandatory: !editing },
            placeholder: "hotspot.zone.address_range.placeholder",
            disabled: editing,
        },
        {
            type: "text",
            name: "wifi_name",
            label: { labelText: "hotspot.zone.wifi_name.label", tooltip: "hotspot.zone.wifi_name.tooltip" },
            placeholder: "hotspot.zone.wifi_name.placeholder",
        },
        {
            type: "custom",
            name: "router_check",
            className: "col-span-full",
            render: () => createElement(HotspotRouterCheck, { zoneId }),
        },
        {
            type: "dropdown",
            name: "owner_reseller_id",
            label: { labelText: "hotspot.zone.owner.label" },
            placeholder: "hotspot.zone.owner.placeholder",
            api: "/dropdown-resellers/company",
            valueMapping: { idKey: "id", labelKey: "name" },
            isClearable: true,
        },
        {
            type: "text",
            name: "login_title",
            label: { labelText: "hotspot.zone.login_title.label" },
            placeholder: "hotspot.zone.login_title.placeholder",
        },
        {
            type: "tel",
            name: "help_phone",
            label: { labelText: "hotspot.zone.help_phone.label" },
            placeholder: "hotspot.zone.help_phone.placeholder",
        },
        {
            type: "switch",
            name: "status",
            label: { labelText: "hotspot.zone.status.label" },
        },
        {
            type: "switch",
            name: "online_sale",
            label: { labelText: "hotspot.zone.online_sale.label", tooltip: "hotspot.zone.online_sale.tooltip" },
        },
        {
            type: "switch",
            name: "sms_code",
            label: { labelText: "hotspot.zone.sms_code.label", tooltip: "hotspot.zone.sms_code.tooltip" },
        },
    ];
};

export default HotspotZoneFormFieldSchema;
