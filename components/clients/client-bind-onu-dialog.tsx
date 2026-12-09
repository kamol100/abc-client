"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useFetch } from "@/app/actions";
import FormBuilder from "@/components/form-wrapper/form-builder";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import { MyDialog } from "@/components/my-dialog";
import { onuIdentity, onuLabel, type OnuRow } from "@/components/onu/onu-type";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { type PaginatedApiResponse } from "@/hooks/use-api-query";

// The same lists the ONU page's bind dialog refreshes: a binding can move a client between ONUs.
const INVALIDATE_KEYS = ["onus", "clients", "olts", "olt-clients"];

export const ClientBindOnuSchema = z.object({
    onu_id: z.string({ required_error: "client.bind_onu.errors.onu" }).min(1, { message: "client.bind_onu.errors.onu" }),
});

const BIND_FIELDS: FieldConfig[] = [
    {
        type: "dropdown",
        name: "onu_id",
        label: { labelText: "client.bind_onu.onu", mandatory: true },
        placeholder: "client.bind_onu.onu_placeholder",
        // Each ONU with its serial / MAC, OLT and the client it serves now (clients.onu-bind).
        api: "/dropdown-onus",
    },
];

interface Props {
    client: { name?: string | null };
    clientUuid: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/**
 * Bind an ONU to this client (clients.onu-bind), from the client list or the client view: the ONU
 * page's bind the other way round. An ONU that serves another client moves to this one.
 */
export default function ClientBindOnuDialog({ client, clientUuid, open, onOpenChange }: Props) {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const queryClient = useQueryClient();

    // The ONU(s) this client has now; the ONU list needs onus.access.
    const { data: current } = useApiQuery<PaginatedApiResponse<OnuRow>>({
        queryKey: ["onus", "client", clientUuid],
        url: `onus?client_uuid=${encodeURIComponent(clientUuid)}`,
        pagination: false,
        enabled: open && clientUuid !== "" && hasPermission("onus.access"),
    });
    const currentOnus = current?.data?.data ?? [];

    return (
        <MyDialog
            size="xl"
            title="client.bind_onu.title"
            titleValues={{ name: client.name ?? "" }}
            open={open}
            onOpenChange={onOpenChange}
        >
            <div className="mb-4 flex min-h-[3.25rem] flex-col justify-center gap-1 rounded-md border bg-muted/40 p-3 text-sm">
                <span>
                    <span className="text-muted-foreground">{t("onu.bind.current")}:</span>{" "}
                    {currentOnus.length > 0 ? (
                        currentOnus.map((onu, index) => (
                            <span key={onu.id}>
                                {index > 0 && ", "}
                                <strong>{onuLabel(onu)}</strong>
                                {onuIdentity(onu) && (
                                    <span className="font-mono text-xs text-muted-foreground"> {onuIdentity(onu)}</span>
                                )}
                            </span>
                        ))
                    ) : (
                        <span>{t("client.bind_onu.none")}</span>
                    )}
                </span>
                <span className="text-xs text-muted-foreground">{t("client.bind_onu.help")}</span>
            </div>
            <FormBuilder
                formSchema={BIND_FIELDS}
                schema={ClientBindOnuSchema}
                mode="create"
                successMessage="onu.bind.saved"
                submitTitle={t("onu.bind.save")}
                onSubmit={async (payload) => {
                    const result = await useFetch({
                        url: `/clients/${encodeURIComponent(clientUuid)}/onu`,
                        method: "PUT",
                        data: { onu_id: String(payload.onu_id) },
                    });
                    if (!result?.success) throw result;
                    INVALIDATE_KEYS.forEach((key) => void queryClient.invalidateQueries({ queryKey: [key] }));
                    return result.data;
                }}
            />
        </MyDialog>
    );
}
