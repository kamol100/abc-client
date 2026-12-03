import { z } from "zod";

const NetworkRefSchema = z
  .object({
    id: z.coerce.number(),
    name: z.string(),
  })
  .passthrough();

const ResellerRefSchema = z
  .object({
    id: z.coerce.number().optional(),
    uuid: z.string().optional(),
    name: z.string().nullable().optional(),
  })
  .passthrough();

const ClientRefSchema = z
  .object({
    id: z.coerce.number().optional(),
    name: z.string().nullable().optional(),
  })
  .passthrough();

export const ResellerPackageRowSchema = z
  .object({
    id: z.coerce.number(),
    network_id: z.coerce.number().nullable().optional(),
    name: z.string(),
    mikrotik_profile: z.string().nullable().optional(),
    bandwidth: z.string().nullable().optional(),
    price: z.coerce.number().nullable().optional(),
    buying_price: z.coerce.number().nullable().optional(),
    note: z.string().nullable().optional(),
    is_reseller_package: z.coerce.number().default(0),
    network: NetworkRefSchema.nullable().optional(),
    reseller: ResellerRefSchema.nullable().optional(),
    clients: z.array(ClientRefSchema).nullable().optional(),
    active_clients: z.coerce.number().default(0),
    inactive_clients: z.coerce.number().default(0),
  })
  .passthrough();

export type ResellerPackageRow = z.infer<typeof ResellerPackageRowSchema>;

export const ResellerPackageFormSchema = z.object({
  network_id: z.coerce.number({
    required_error: "package.network.errors.required",
    invalid_type_error: "package.network.errors.required",
  }).min(1, { message: "package.network.errors.required" }),
  name: z
    .string({
      required_error: "package.name.errors.required",
      invalid_type_error: "package.name.errors.invalid",
    })
    .min(2, { message: "package.name.errors.min" }),
  mikrotik_profile: z.string().nullable().optional().default(""),
  bandwidth: z
    .string({
      required_error: "package.bandwidth.errors.required",
      invalid_type_error: "package.bandwidth.errors.invalid",
    })
    .min(2, { message: "package.bandwidth.errors.min" }),
  price: z.coerce
    .number({
      invalid_type_error: "package.price.errors.invalid",
    })
    .min(0, { message: "package.price.errors.min" })
    .default(0),
  buying_price: z.coerce
    .number({
      invalid_type_error: "package.buying_price.errors.invalid",
    })
    .min(0, { message: "package.buying_price.errors.min" })
    .default(0),
  is_reseller_package: z.coerce.number().default(0),
  note: z.string().nullable().optional().default(""),
});

export type ResellerPackageFormInput = z.input<typeof ResellerPackageFormSchema>;
export type ResellerPackagePayload = z.output<typeof ResellerPackageFormSchema>;
