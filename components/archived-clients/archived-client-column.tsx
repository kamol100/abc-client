"use client";

import { useEffect } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { format, parseISO } from "date-fns";
import { ColumnDef, Row } from "@tanstack/react-table";
import { RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { z } from "zod";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions, type RowAction, type RowDialogState } from "@/components/data-table/row-actions/row-actions";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import FormBuilder, { VisibleFormField } from "@/components/form-wrapper/form-builder";
import { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import { FormLoader } from "@/components/loader";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { usePermissions, useProfile } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import ClientNamePhoneCell from "@/components/clients/client-name-phone-cell";
import ClientZoneAddressCell from "@/components/clients/client-zone-address-cell";
import ClientPackageCell from "@/components/clients/client-package-cell";
import { clientPackageOptionLabel } from "@/components/client-packages/client-package-option-label";
import { getClientId } from "@/components/clients/client-type";
import { resellerPackagesApi } from "@/components/clients/reseller-package-api";
import {
    ArchivedClientRestoreSchema,
    ArchivedClientRow,
    ownPackagesApi,
    ResellerRestoreSchema,
    restorablePackageId,
} from "@/components/archived-clients/archived-client-type";

const ResellerOptionSchema = z.object({
    id: z.number(),
    name: z.string(),
}).passthrough();

const PackageOptionSchema = z.object({ id: z.coerce.number() }).passthrough();

function archivedDate(value: string | null | undefined): string {
    if (!value) return "—";
    const parsed = parseISO(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return format(parsed, "dd MMM yyyy");
}

function restoreFields(): FormFieldConfig[] {
    return [
        {
            type: "radio",
            name: "mode",
            label: { labelText: "archived_client.mode.label" },
            direction: "col",
            defaultValue: "own",
            options: [
                { label: "archived_client.mode.options.own", value: "own" },
                { label: "archived_client.mode.options.reseller", value: "reseller" },
            ],
        },
        {
            type: "dropdown",
            name: "reseller_id",
            label: { labelText: "archived_client.reseller.label", mandatory: true },
            placeholder: "archived_client.reseller.placeholder",
            api: "/dropdown-resellers/company",
            valueMapping: { idKey: "id", labelKey: "name" },
            isClearable: true,
            visibleWhen: { field: "mode", equals: "reseller", resetValue: null },
        },
        // The client comes back on a package of its new owner. One field per owner kind: the
        // reseller's packages follow the chosen reseller, the company's are the caller's own.
        {
            type: "dropdown",
            name: "reseller_package_id",
            label: { labelText: "archived_client.package.label" },
            placeholder: "archived_client.package.placeholder",
            dependsOn: { field: "reseller_id", buildApi: (resellerId) => resellerPackagesApi(resellerId) },
            valueMapping: { idKey: "id", labelKey: "name", formatLabel: clientPackageOptionLabel },
            isClearable: true,
            visibleWhen: { field: "mode", equals: "reseller", resetValue: null },
        },
        {
            type: "dropdown",
            name: "own_package_id",
            label: { labelText: "archived_client.package.label" },
            placeholder: "archived_client.package.placeholder",
            api: "/dropdown-network-packages",
            valueMapping: { idKey: "id", labelKey: "name", formatLabel: clientPackageOptionLabel },
            isClearable: true,
            visibleWhen: { field: "mode", equals: "own", resetValue: null },
        },
    ];
}

function ResellerPreselect({ resellerId }: { resellerId: number | null }) {
    const mode = useWatch({ name: "mode" });
    const current = useWatch({ name: "reseller_id" });
    const { setValue } = useFormContext();

    useEffect(() => {
        if (mode !== "reseller" || resellerId === null) return;
        if (current === resellerId) return;
        if (current !== null && current !== undefined && current !== "") return;
        setValue("reseller_id", resellerId, { shouldValidate: true, shouldDirty: false });
    }, [mode, resellerId, current, setValue]);

    return null;
}

function RestoreArchivedClientForm({
    clientId,
    resellerId,
    onRestored,
}: {
    clientId: string;
    resellerId: number | null;
    onRestored: () => void;
}) {
    const { t } = useTranslation();
    const fields = restoreFields();

    return (
        <FormBuilder
            formSchema={fields}
            schema={ArchivedClientRestoreSchema}
            data={{
                mode: resellerId ? "reseller" : "own",
                reseller_id: resellerId,
            }}
            api={`/archived-clients/${clientId}/restore`}
            mode="create"
            method="POST"
            queryKey="archived-clients,clients"
            successMessage="archived_client.messages.restored"
            submitTitle="archived_client.actions.restore"
            grids={1}
            onClose={onRestored}
            transformPayload={(values) => ({
                mode: values.mode,
                reseller_id: values.mode === "reseller" ? values.reseller_id : null,
                package_id: (values.mode === "reseller" ? values.reseller_package_id : values.own_package_id) ?? null,
            })}
        >
            {(renderField) => (
                <div className="grid gap-4">
                    <ResellerPreselect resellerId={resellerId} />
                    {fields.map((field) => (
                        <VisibleFormField key={field.name} field={field}>
                            {renderField(field)}
                        </VisibleFormField>
                    ))}
                    <p className="text-xs text-muted-foreground">{t("archived_client.package.note")}</p>
                </div>
            )}
        </FormBuilder>
    );
}

function RestoreArchivedClientBody({
    client,
    open,
    onRestored,
}: {
    client: ArchivedClientRow;
    open: boolean;
    onRestored: () => void;
}) {
    const clientId = getClientId(client) ?? "";
    const { data, isLoading, isError } = useApiQuery<ApiResponse<unknown>>({
        queryKey: ["dropdown-resellers", "archived-restore", clientId],
        url: "dropdown-resellers/company",
        pagination: false,
        enabled: open,
    });

    const parsed = z.array(ResellerOptionSchema).safeParse(data?.data);
    const resellers = parsed.success ? parsed.data : [];
    const previousId = client.reseller?.id ?? null;
    const validResellerId = !isError && previousId !== null && resellers.some((reseller) => reseller.id === previousId)
        ? previousId
        : null;

    if (isLoading) return <FormLoader />;

    return (
        <RestoreArchivedClientForm
            key={validResellerId ?? "own"}
            clientId={clientId}
            resellerId={validResellerId}
            onRestored={onRestored}
        />
    );
}

function DeleteArchivedClientDialog({
    client,
    open,
    onOpenChange,
}: {
    client: ArchivedClientRow;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { t } = useTranslation();
    const clientId = getClientId(client) ?? "";
    const { mutateAsync: deleteClient, isPending } = useApiMutation({
        url: `/archived-clients/${clientId}`,
        method: "DELETE",
        invalidateKeys: "archived-clients",
        successMessage: "archived_client.messages.deleted",
        defaultErrorMessage: "common.delete_failed",
    });

    const handleDelete = async (close: () => void) => {
        await deleteClient();
        close();
    };

    return (
        <MyDialog
            open={open}
            onOpenChange={onOpenChange}
            size="sm"
            loading={isPending}
            footer={({ close, loading }) => (
                <>
                    <MyButton
                        action="cancel"
                        variant="outline"
                        size="default"
                        onClick={close}
                        disabled={loading}
                        title={t("common.cancel")}
                    />
                    <MyButton
                        action="delete"
                        variant="default"
                        size="default"
                        onClick={() => handleDelete(close)}
                        disabled={loading}
                        loading={loading}
                        title={t("archived_client.actions.permanent_delete")}
                    />
                </>
            )}
        >
            <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                    <TriangleAlert className="h-8 w-8 text-destructive" />
                </div>
                <div className="space-y-2">
                    <DialogTitle className="text-center">
                        {t("archived_client.permanent_delete_title")}
                    </DialogTitle>
                    <DialogDescription className="text-center">
                        {t("archived_client.delete_confirmation")}
                    </DialogDescription>
                </div>
            </div>
        </MyDialog>
    );
}

/**
 * The restore form of reseller staff. The client comes back as their reseller's own, so no
 * owner is asked: only the package, filled with the client's own when it is still one of theirs.
 */
function ResellerRestoreBody({
    client,
    open,
    onRestored,
}: {
    client: ArchivedClientRow;
    open: boolean;
    onRestored: () => void;
}) {
    const { t } = useTranslation();
    const clientId = getClientId(client) ?? "";
    const packagesApi = ownPackagesApi(client.network_id);
    const { data, isLoading } = useApiQuery<ApiResponse<unknown>>({
        queryKey: ["dropdown-network-packages", "archived-restore", clientId],
        url: packagesApi.slice(1),
        pagination: false,
        enabled: open,
    });

    if (isLoading) return <FormLoader />;

    const parsed = z.array(PackageOptionSchema).safeParse(data?.data);
    const ownPackageIds = parsed.success ? parsed.data.map((option) => option.id) : [];
    const field: FormFieldConfig = {
        type: "dropdown",
        name: "package_id",
        label: { labelText: "archived_client.package.label", mandatory: true },
        placeholder: "archived_client.package.choose",
        api: packagesApi,
        valueMapping: { idKey: "id", labelKey: "name", formatLabel: clientPackageOptionLabel },
    };

    return (
        <FormBuilder
            formSchema={[field]}
            schema={ResellerRestoreSchema}
            data={{ package_id: restorablePackageId(client, ownPackageIds) }}
            api={`/archived-clients/${clientId}/restore`}
            mode="create"
            method="POST"
            queryKey="archived-clients,clients"
            successMessage="archived_client.messages.restored"
            submitTitle="archived_client.actions.restore"
            grids={1}
            onClose={onRestored}
            transformPayload={(values) => ({ package_id: values.package_id })}
        >
            {(renderField) => (
                <div className="grid gap-4">
                    {renderField(field)}
                    <p className="text-xs text-muted-foreground">{t("archived_client.inactive_note")}</p>
                </div>
            )}
        </FormBuilder>
    );
}

/** Restores an archived client: company staff choose the owner, reseller staff restore their own. */
function RestoreArchivedClientDialog({ client, open, onOpenChange }: { client: ArchivedClientRow } & RowDialogState) {
    const { profile } = useProfile();
    const isReseller = Boolean(profile?.reseller);
    const Body = isReseller ? ResellerRestoreBody : RestoreArchivedClientBody;

    return (
        <MyDialog
            open={open}
            onOpenChange={onOpenChange}
            size="md"
            title="archived_client.restore_title"
            description={isReseller ? "archived_client.restore_description_reseller" : "archived_client.restore_description"}
        >
            <Body
                client={client}
                open={open}
                onRestored={() => onOpenChange(false)}
            />
        </MyDialog>
    );
}

/** An archived client's actions (⚙ → Row actions on the archived clients list). Dialogs mount only while open. */
function ArchivedClientActions({ row }: { row: Row<ArchivedClientRow> }) {
    const { hasPermission } = usePermissions();
    const client = row.original;

    const actions: RowAction[] = [
        {
            key: "restore",
            label: "archived_client.actions.restore",
            icon: RotateCcw,
            permitted: hasPermission("archived-clients.restore"),
            dialog: (state) => <RestoreArchivedClientDialog client={client} {...state} />,
        },
        {
            key: "delete",
            label: "archived_client.actions.permanent_delete",
            icon: Trash2,
            danger: true,
            permitted: hasPermission("archived-clients.delete"),
            dialog: (state) => <DeleteArchivedClientDialog client={client} {...state} />,
        },
    ];

    return <RowActions actions={actions} defaultStyle="dropdown" empty={null} />;
}

export function useArchivedClientColumns(): ColumnDef<ArchivedClientRow>[] {
    const { t } = useTranslation();

    return [
        {
            id: "sid",
            accessorKey: "sid",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.table.sid" />
            ),
            cell: ({ row }) => <span className="whitespace-nowrap text-sm font-semibold">{row.original.sid || "—"}</span>,
            enableSorting: false,
            enableHiding: false,
        },
        {
            id: "id_name_phone",
            accessorKey: "name",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.table.id_name_phone" />
            ),
            cell: ({ row }) => <ClientNamePhoneCell client={row.original} linkToView={false} />,
            enableSorting: false,
            enableHiding: false,
        },
        {
            id: "zone_address_network",
            accessorKey: "zone",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.table.zone_address_network" />
            ),
            cell: ({ row }) => <ClientZoneAddressCell client={row.original} />,
            enableSorting: false,
        },
        {
            id: "connection_package",
            accessorKey: "package",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.table.connection_package" />
            ),
            cell: ({ row }) => <ClientPackageCell client={row.original} />,
            enableSorting: false,
        },
        {
            id: "reseller",
            accessorKey: "reseller",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="archived_client.reseller.label" />
            ),
            cell: ({ row }) => (
                <span className="text-sm">
                    {row.original.reseller?.name || t("archived_client.company_owned")}
                </span>
            ),
            enableSorting: false,
        },
        {
            id: "deleted_at",
            accessorKey: "deleted_at",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="archived_client.deleted_at" />
            ),
            cell: ({ row }) => (
                <span className="text-sm text-muted-foreground">{archivedDate(row.original.deleted_at)}</span>
            ),
            enableSorting: false,
        },
        {
            id: "status",
            accessorKey: "status",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.status.label" />
            ),
            cell: ({ row }) => (
                <span className="text-sm">
                    {Number(row.original.status) === 1 ? t("common.active") : t("common.inactive")}
                </span>
            ),
            enableSorting: false,
        },
        {
            id: "actions",
            header: ({ column }) => (
                <DataTableColumnHeader
                    column={column}
                    className="flex justify-end capitalize"
                    title="common.actions"
                />
            ),
            cell: ({ row }) => <ArchivedClientActions row={row} />,
        },
    ];
}
