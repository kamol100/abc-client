import { z } from "zod";

const DeviceTypeRefSchema = z.object({
  id: z.coerce.number(),
  name: z.string(),
});

const NetworkRefSchema = z.object({
  id: z.coerce.number(),
  name: z.string(),
});

const ZoneRefSchema = z.object({
  id: z.coerce.number(),
  name: z.string(),
});

const DeviceRefSchema = z.object({
  id: z.coerce.number(),
  name: z.string(),
});

export const DeviceRowSchema = z
  .object({
    id: z.coerce.number(),
    name: z.string(),
    device_ip: z.string().nullable().optional(),
    input_port: z.coerce.string().nullable().optional(),
    total_port: z.coerce.string().nullable().optional(),
    latitude: z.coerce.number().nullable().optional(),
    longitude: z.coerce.number().nullable().optional(),
    device_order: z.coerce.number().nullable().optional(),
    fiber_code: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
    status: z.union([z.string(), z.coerce.number()]).optional(),
    network_id: z.coerce.number().nullable().optional(),
    network: NetworkRefSchema.nullable().optional(),
    zone_id: z.coerce.number().nullable().optional(),
    zone: ZoneRefSchema.nullable().optional(),
    device_type_id: z.coerce.number().nullable().optional(),
    device_type: DeviceTypeRefSchema.nullable().optional(),
    device_id: z.coerce.number().nullable().optional(),
    device: DeviceRefSchema.nullable().optional(),
  })
  .passthrough();

export type DeviceRow = z.infer<typeof DeviceRowSchema>;

export const DeviceFormSchema = z.object({
  name: z
    .string({
      required_error: "device.name.errors.required",
      invalid_type_error: "device.name.errors.invalid",
    })
    .min(2, { message: "device.name.errors.min" }),
  network_id: z.coerce
    .number({
      required_error: "device.network.errors.required",
      invalid_type_error: "device.network.errors.required",
    })
    .min(1, { message: "device.network.errors.required" }),
  device_type_id: z.coerce
    .number({
      required_error: "device.device_type.errors.required",
      invalid_type_error: "device.device_type.errors.required",
    })
    .min(1, { message: "device.device_type.errors.required" }),
  device_id: z.coerce.number().nullable().optional(),
  zone_id: z.coerce.number().nullable().optional(),
  device_ip: z.string().nullable().optional().default(""),
  input_port: z.coerce.string().nullable().optional().default(""),
  total_port: z.coerce.string().nullable().optional().default(""),
  latitude: z.coerce.number().nullable().optional(),
  longitude: z.coerce.number().nullable().optional(),
  device_order: z.coerce.number().nullable().optional().default(0),
  fiber_code: z.string().nullable().optional().default(""),
  note: z.string().nullable().optional().default(""),
  status: z.union([z.enum(["active", "inactive"]), z.coerce.number()]).optional(),
  // Ping the device automatically (the API turns it off when not sent); the add form starts with it on.
  monitor_enabled: z.boolean().nullable().optional(),
  // ONUs per PON port for the OLT health page; empty = GPON 128 / EPON 64.
  pon_port_capacity: z.preprocess(
    (value) => (value === "" ? null : value),
    z.coerce
      .number({ invalid_type_error: "device.pon_port_capacity.errors.range" })
      .int({ message: "device.pon_port_capacity.errors.range" })
      .min(1, { message: "device.pon_port_capacity.errors.range" })
      .max(1024, { message: "device.pon_port_capacity.errors.range" })
      .nullable(),
  ).optional(),
  // OLT access; the API stores the secrets encrypted in olt_accesses and never returns them.
  // Same rules as the OLT access form: community = printable ASCII without spaces (max 64), the rest printable ASCII.
  snmp_community: z
    .string()
    .max(64, { message: "olt.access.errors.max_64" })
    .regex(/^[\x21-\x7E]*$/, { message: "olt.access.errors.community_chars" })
    .nullable()
    .optional(),
  cli_protocol: z.enum(["telnet", "ssh"]).nullable().optional(),
  cli_username: z
    .string()
    .max(100, { message: "olt.access.errors.max_100" })
    .regex(/^[\x20-\x7E]*$/, { message: "olt.access.errors.printable" })
    .nullable()
    .optional(),
  cli_password: z
    .string()
    .max(255, { message: "olt.access.errors.max" })
    .regex(/^[\x20-\x7E]*$/, { message: "olt.access.errors.printable" })
    .nullable()
    .optional(),
});

export type DeviceFormInput = z.input<typeof DeviceFormSchema>;
export type DevicePayload = z.output<typeof DeviceFormSchema>;
