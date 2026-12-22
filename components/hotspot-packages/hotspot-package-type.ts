import { z } from "zod";

/** The units a package's time is written in; the API keeps minutes. */
export const VALIDITY_UNITS = ["days", "hours", "minutes"] as const;
export type ValidityUnit = (typeof VALIDITY_UNITS)[number];

const UNIT_MINUTES: Record<ValidityUnit, number> = { minutes: 1, hours: 60, days: 1440 };

/** The longest a voucher runs: one year (the API checks the same). */
export const MAX_VALIDITY_MINUTES = 525600;

export const HotspotPackageRowSchema = z.object({
    /** The package's uuid. */
    id: z.string(),
    name: z.string(),
    download_mbps: z.coerce.number(),
    upload_mbps: z.coerce.number(),
    validity_minutes: z.coerce.number(),
    validity_value: z.coerce.number(),
    validity_unit: z.enum(VALIDITY_UNITS),
    /** null: no data limit. */
    data_limit_gb: z.coerce.number().nullable().optional(),
    devices: z.coerce.number(),
    price: z.coerce.number(),
    reseller_price: z.coerce.number(),
    all_zones: z.boolean(),
    /** The zones of a package that is not sold everywhere; id is the zone's uuid. */
    zones: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
    status: z.boolean(),
}).passthrough();

export type HotspotPackageRow = z.infer<typeof HotspotPackageRowSchema>;

export type HotspotPackageTotals = {
    total: number;
    on_sale: number;
    off: number;
};

/** A router the save could not put the packages on. */
export type RouterWarning = {
    network_id: number;
    network: string;
    message: string;
};

const requiredNumber = (key: string) =>
    z.coerce.number({
        required_error: `hotspot.package.${key}.errors.required`,
        invalid_type_error: `hotspot.package.${key}.errors.required`,
    });

/** An empty input means "no limit". */
const optionalNumber = z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.coerce.number().min(0.1, { message: "hotspot.package.data_limit.errors.min" }).max(10000, { message: "hotspot.package.data_limit.errors.max" }).nullable(),
);

export const HotspotPackageFormSchema = z.object({
    name: z.string({
        required_error: "hotspot.package.name.errors.required",
        invalid_type_error: "hotspot.package.name.errors.required",
    }).trim().min(2, { message: "hotspot.package.name.errors.min" }).max(100, { message: "hotspot.package.name.errors.max" }),
    download_mbps: requiredNumber("download").min(0.1, { message: "hotspot.package.download.errors.required" }).max(10000, { message: "hotspot.package.download.errors.max" }),
    upload_mbps: requiredNumber("upload").min(0.1, { message: "hotspot.package.upload.errors.required" }).max(10000, { message: "hotspot.package.upload.errors.max" }),
    validity_value: requiredNumber("validity").int({ message: "hotspot.package.validity.errors.whole" }).min(1, { message: "hotspot.package.validity.errors.required" }),
    validity_unit: z.enum(VALIDITY_UNITS, {
        required_error: "hotspot.package.validity_unit.errors.required",
        invalid_type_error: "hotspot.package.validity_unit.errors.required",
    }),
    data_limit_gb: optionalNumber,
    devices: requiredNumber("devices").int({ message: "hotspot.package.devices.errors.range" }).min(1, { message: "hotspot.package.devices.errors.range" }).max(20, { message: "hotspot.package.devices.errors.range" }),
    price: requiredNumber("price").int({ message: "hotspot.package.price.errors.whole" }).min(0, { message: "hotspot.package.price.errors.required" }),
    reseller_price: requiredNumber("reseller_price").int({ message: "hotspot.package.price.errors.whole" }).min(0, { message: "hotspot.package.reseller_price.errors.required" }),
    all_zones: z.boolean().optional().default(true),
    zone_ids: z.array(z.string()).nullable().optional(),
    status: z.boolean().optional().default(true),
}).superRefine((values, context) => {
    if (values.validity_value * UNIT_MINUTES[values.validity_unit] > MAX_VALIDITY_MINUTES) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ["validity_value"], message: "hotspot.package.validity.errors.max" });
    }
    if (values.reseller_price > values.price) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ["reseller_price"], message: "hotspot.package.reseller_price.errors.above_price" });
    }
    if (!values.all_zones && !values.zone_ids?.length) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ["zone_ids"], message: "hotspot.package.zones.errors.required" });
    }
});

export type HotspotPackageFormInput = z.input<typeof HotspotPackageFormSchema>;
export type HotspotPackagePayload = z.output<typeof HotspotPackageFormSchema>;
