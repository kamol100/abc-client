import { z } from "zod";
import { WalletResourceRowSchema } from "@/components/wallets/wallet-type";
import { toApiDateString } from "@/lib/helper/helper";
import { optionalBdMobile, requiredBdMobile } from "@/lib/phone";
import { refineStrongPassword } from "@/lib/auth/password-policy";

const UserRefSchema = z.object({
    id: z.coerce.number().optional(),
    uuid: z.string().optional(),
    username: z.string().nullable().optional(),
}).passthrough();

const NamedRefSchema = z.object({
    id: z.coerce.number(),
    name: z.string(),
}).passthrough();

const UpazilaRefSchema = z.object({
    id: z.coerce.number().optional(),
    name: z.string().nullable().optional(),
}).passthrough();

const ResellerPackageRowSchema = z.object({
    id: z.coerce.number(),
    name: z.string().nullable().optional(),
    mikrotik_profile: z.string().nullable().optional(),
    bandwidth: z.string().nullable().optional(),
    is_reseller_package: z.coerce.number().default(0),
    buying_price: z.coerce.number().nullable().optional(),
}).passthrough();

const ResellerClientRowSchema = z.object({
    id: z.coerce.number(),
    name: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    status: z.coerce.number().nullable().optional(),
    package: NamedRefSchema.nullable().optional(),
    network: NamedRefSchema.nullable().optional(),
    zone: NamedRefSchema.nullable().optional(),
}).passthrough();

export type UserRef = z.infer<typeof UserRefSchema>;
export type NamedRef = z.infer<typeof NamedRefSchema>;
export type ResellerPackageRow = z.infer<typeof ResellerPackageRowSchema>;
export type ResellerClientRow = z.infer<typeof ResellerClientRowSchema>;

export const ResellerExportFileRowSchema = z.object({
    path: z.string(),
    name: z.string(),
    size: z.number(),
    last_modified: z.number(),
});
export type ResellerExportFileRow = z.infer<typeof ResellerExportFileRowSchema>;

export const ResellerRowSchema = z.object({
    id: z.string().nullable().optional(),
    reseller_id: z.string().nullable().optional(),
    wallet: WalletResourceRowSchema.nullable().optional(),
    name: z.string(),
    username: z.string().nullable().optional(),
    password: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    prefix: z.string().nullable().optional(),
    status: z.coerce.number().default(1),
    company: z.string().nullable().optional(),
    company_phone: z.string().nullable().optional(),
    company_address: z.string().nullable().optional(),
    over_due_amount: z.coerce.number().nullable().optional(),
    billing_type: z.string().nullable().optional(),
    auto_recharge: z.coerce.number().nullable().optional(),
    terminate_hour: z.coerce.number().nullable().optional(),
    terminate_minute: z.coerce.number().nullable().optional(),
    serial_start_from: z.coerce.number().nullable().optional(),
    gender: z.string().nullable().optional(),
    father_name: z.string().nullable().optional(),
    mother_name: z.string().nullable().optional(),
    present_address: z.string().nullable().optional(),
    permanent_address: z.string().nullable().optional(),
    social_media_account: z.string().nullable().optional(),
    avatar: z.string().nullable().optional(),
    nid_front: z.string().nullable().optional(),
    nid_back: z.string().nullable().optional(),
    agent_id: z.coerce.number().nullable().optional(),
    commission: z.coerce.number().nullable().optional(),
    count_commission: z.boolean().nullable().optional(),
    agent: NamedRefSchema.nullable().optional(),
    join_date: z.string().nullable().optional(),
    user: UserRefSchema.nullable().optional(),
    network: NamedRefSchema.nullable().optional(),
    zone: NamedRefSchema.nullable().optional(),
    upazilas: z.array(UpazilaRefSchema).nullable().optional(),
    package: z.array(ResellerPackageRowSchema).nullable().optional(),
    active_clients: z.coerce.number().default(0),
    inactive_clients: z.coerce.number().default(0),
    network_id: z.coerce.number().nullable().optional(),
    zone_id: z.coerce.number().nullable().optional(),
    package_id: z.array(z.coerce.number()).nullable().optional(),
}).passthrough();

export type ResellerRow = z.infer<typeof ResellerRowSchema>;

const ResellerFormBaseSchema = z
    .object({
        id: z.string().nullable().optional(),
        name: z.string({
            required_error: "reseller.name.errors.required",
            invalid_type_error: "reseller.name.errors.required",
        }).min(2, { message: "reseller.name.errors.min" }),
        username: z.string().nullable().optional(),
        // Set only when creating. The edit form has no password field and does not send one.
        password: z.string().nullable().optional(),
        phone: requiredBdMobile("reseller.phone.errors.required"),
        network_id: z.coerce.number({
            invalid_type_error: "reseller.network.errors.required",
        }).min(1, { message: "reseller.network.errors.required" }),
        zone_id: z.coerce.number().nullable().optional(),
        package_id: z.array(z.coerce.number()).default([]),
        company: z.string().nullable().optional().default(""),
        company_phone: optionalBdMobile().optional(),
        company_address: z.string().nullable().optional().default(""),
        prefix: z.string().nullable().optional().default(""),
        status: z.coerce.number().default(1),
        over_due_amount: z.coerce.number().nullable().optional().default(0),
        billing_type: z.enum(["postpaid", "prepaid"]).default("prepaid"),
        auto_recharge: z.coerce.number().default(1),
        terminate_hour: z.coerce.number().nullable().optional(),
        terminate_minute: z.coerce.number().nullable().optional(),
        serial_start_from: z.coerce.number().nullable().optional(),
        father_name: z.string().nullable().optional().default(""),
        mother_name: z.string().nullable().optional().default(""),
        present_address: z.string().nullable().optional().default(""),
        permanent_address: z.string().nullable().optional().default(""),
        social_media_account: z.string().nullable().optional().default(""),
        email: z.string().nullable().optional().default(""),
        avatar: z.string().nullable().optional(),
        nid_front: z.string().nullable().optional(),
        nid_back: z.string().nullable().optional(),
        gender: z.enum(["male", "female"]).default("male"),
        agent_id: z.preprocess(
            (value) => (value === "" || value === undefined || value === null ? null : value),
            z.coerce.number({
                invalid_type_error: "reseller.agent.errors.invalid",
            }).int().positive({ message: "reseller.agent.errors.invalid" }).nullable(),
        ),
        commission: z.preprocess(
            (value) => (value === "" || value === undefined || value === null ? null : value),
            z.coerce.number({
                invalid_type_error: "reseller.commission.errors.invalid",
            }).int({ message: "reseller.commission.errors.integer" }).min(0, { message: "reseller.commission.errors.min" }).nullable(),
        ),
        count_commission: z.boolean().optional().default(false),
        join_date: z.preprocess(
            (value) => (value instanceof Date ? toApiDateString(value, "dmy") : value),
            z.string().nullable().optional().default(toApiDateString(new Date(), "dmy") ?? ""),
        ),
    });

export const getResellerFormSchema = (mode: "create" | "edit" = "create") =>
    ResellerFormBaseSchema.superRefine((data, ctx) => {
        if (mode === "create") {
            if (!data.username || data.username.trim().length < 1) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["username"],
                    message: "reseller.username.errors.required",
                });
            }
            if (!data.password || data.password.trim().length < 1) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["password"],
                    message: "reseller.password.errors.required",
                });
            } else {
                refineStrongPassword(data.password, ctx, ["password"]);
            }
        }
        if (data.agent_id != null && data.commission == null) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["commission"],
                message: "reseller.commission.errors.required",
            });
        }
    });

export const ResellerFormSchema = getResellerFormSchema("create");

export type ResellerFormInput = z.input<typeof ResellerFormSchema>;
export type ResellerPayload = z.output<typeof ResellerFormSchema>;

export const ResellerWalletMethodValues = ["cash", "bank"] as const;

export const ResellerWalletRechargeFormSchema = z.object({
    balance: z.coerce
        .number({
            required_error: "reseller.wallet_recharge.balance.errors.required",
            invalid_type_error: "reseller.wallet_recharge.balance.errors.required",
        })
        .gt(0, { message: "reseller.wallet_recharge.balance.errors.min" }),
    fund_id: z.coerce
        .number({
            required_error: "reseller.wallet_recharge.fund.errors.required",
            invalid_type_error: "reseller.wallet_recharge.fund.errors.required",
        })
        .int()
        .min(1, { message: "reseller.wallet_recharge.fund.errors.required" }),
    note: z.string().nullable().optional(),
});

export type ResellerWalletRechargeFormInput = z.input<typeof ResellerWalletRechargeFormSchema>;
export type ResellerWalletRechargePayload = z.output<typeof ResellerWalletRechargeFormSchema>;
