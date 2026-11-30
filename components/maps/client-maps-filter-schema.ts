import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";

export const ClientMapsFilterSchema = (): FieldConfig[] => [
  // Same search as the client list: name, phone, address, SID, PPPoE username.
  {
    type: "text",
    name: "any",
    placeholder: "client_map.filter.any",
    watchForFilter: true,
  },
  {
    type: "dropdown",
    name: "device_id",
    placeholder: "client_map.filter.device",
    api: "/dropdown-devices",
  },
  {
    type: "dropdown",
    name: "network_id",
    placeholder: "client_map.filter.network",
    api: "/dropdown-networks",
  },
  {
    type: "dropdown",
    name: "zone_id",
    placeholder: "client_map.filter.zone",
    api: "/dropdown-zones",
  },
  {
    type: "dropdown",
    name: "status",
    placeholder: "client_map.filter.status",
    options: [
      { value: "active", label: "client_map.status.active" },
      { value: "inactive", label: "client_map.status.inactive" },
    ],
  },
];

export default ClientMapsFilterSchema;
