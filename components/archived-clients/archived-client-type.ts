import { z } from "zod";
import { ClientRowSchema } from "@/components/clients/client-type";

const ArchivedResellerSchema = z.object({
    id: z.number(),
    name: z.string(),
}).passthrough();

export const ArchivedClientRowSchema = ClientRowSchema.extend({
    deleted_at: z.string().nullable().optional(),
    reseller_id: z.number().nullable().optional(),
    reseller: ArchivedResellerSchema.nullable().optional(),
});

export type ArchivedClientRow = z.infer<typeof ArchivedClientRowSchema>;

export const ArchivedClientRestoreSchema = z.object({
    mode: z.enum(["own", "reseller"], {
        required_error: "archived_client.mode.errors.required",
        invalid_type_error: "archived_client.mode.errors.required",
    }),
    reseller_id: z.number().nullable().optional(),
    // The package the client comes back on. Needed only when it is restored under another owner.
    reseller_package_id: z.number().nullable().optional(),
    own_package_id: z.number().nullable().optional(),
}).superRefine((value, context) => {
    if (value.mode === "reseller" && (value.reseller_id === null || value.reseller_id === undefined)) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["reseller_id"],
            message: "archived_client.reseller.errors.required",
        });
    }
});

export type ArchivedClientRestoreInput = z.input<typeof ArchivedClientRestoreSchema>;

/**
 * What reseller staff send to restore one of their reseller's archived clients. The client
 * comes back as their own, so there is no owner to choose: only the package it comes back on.
 */
export const ResellerRestoreSchema = z.object({
    package_id: z.preprocess(
        (value) => (value === "" || value === undefined ? null : value),
        z.coerce.number({ invalid_type_error: "archived_client.package.errors.required" })
            .nullable()
            .refine((value): value is number => value !== null && value > 0, {
                message: "archived_client.package.errors.required",
            }),
    ),
});

/** The caller's own packages (`GET /dropdown-network-packages`), on the client's network when it has one. */
export function ownPackagesApi(networkId: number | string | null | undefined): string {
    return networkId === null || networkId === undefined || networkId === ""
        ? "/dropdown-network-packages"
        : `/dropdown-network-packages/${encodeURIComponent(String(networkId))}`;
}

/**
 * The archived client's package when it is still one the caller may put it on, else null: the
 * package may have been deleted, or belong to another owner, and then one has to be chosen.
 */
export function restorablePackageId(
    client: Pick<ArchivedClientRow, "package">,
    ownPackageIds: readonly number[],
): number | null {
    const current = client.package?.id;
    return typeof current === "number" && ownPackageIds.includes(current) ? current : null;
}
