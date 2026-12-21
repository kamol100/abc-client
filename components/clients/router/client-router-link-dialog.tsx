"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Link2, Unlink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useFetch } from "@/app/actions";
import FormBuilder from "@/components/form-builder/form-builder";
import type { FieldConfig } from "@/components/form-builder/types";
import { CLIENT_ROUTER_QUERY_KEY } from "@/components/clients/router/client-router-type";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import useApiMutation from "@/hooks/use-api-mutation";

export const ClientRouterLinkSchema = z.object({
    router_id: z
        .string({ required_error: "client.router.link.errors.router" })
        .min(1, { message: "client.router.link.errors.router" }),
});

const LINK_FIELDS: FieldConfig[] = [
    {
        type: "dropdown",
        name: "router_id",
        label: { labelText: "client.router.link.router", mandatory: true },
        placeholder: "client.router.link.router_placeholder",
        // Routers with no client: model, serial and the PPPoE username each one dials with (client-routers.bind).
        api: "/client-routers/unlinked",
    },
];

/** "Link router": pick one of the routers that have no client (client-routers.bind). */
export function ClientRouterLinkDialog({ clientUuid }: { clientUuid: string }) {
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    return (
        <MyDialog
            size="md"
            title="client.router.link.title"
            description="client.router.link.help"
            trigger={
                <MyButton action="edit" icon={false} variant="outline" size="sm">
                    <Link2 className="h-4 w-4" />
                    <span>{t("client.router.link.button")}</span>
                </MyButton>
            }
        >
            <FormBuilder
                formSchema={LINK_FIELDS}
                schema={ClientRouterLinkSchema}
                mode="create"
                successMessage="client.router.link.saved"
                submitTitle="client.router.link.save"
                reserveErrorSpace
                onSubmit={async (values) => {
                    const result = await useFetch({
                        url: `/clients/${encodeURIComponent(clientUuid)}/router/bind`,
                        method: "PUT",
                        data: { router_id: String(values.router_id) },
                    });
                    if (!result?.success) throw result;
                    void queryClient.invalidateQueries({ queryKey: [CLIENT_ROUTER_QUERY_KEY, clientUuid] });
                    return result.data;
                }}
            />
        </MyDialog>
    );
}

/** "Unlink": the router stays known but no longer belongs to this client, and the app does not link it again. */
export function ClientRouterUnlinkDialog({ clientUuid, disabled }: { clientUuid: string; disabled?: boolean }) {
    const { t } = useTranslation();
    const { mutateAsync, isPending } = useApiMutation<unknown, { router_id: null }>({
        url: `/clients/${encodeURIComponent(clientUuid)}/router/bind`,
        method: "PUT",
        invalidateKeys: CLIENT_ROUTER_QUERY_KEY,
        successMessage: "client.router.unlink.saved",
    });

    return (
        <MyDialog
            size="sm"
            loading={isPending}
            trigger={
                <MyButton action="edit" icon={false} variant="outline" size="sm" disabled={disabled}>
                    <Unlink className="h-4 w-4" />
                    <span>{t("client.router.unlink.button")}</span>
                </MyButton>
            }
            footer={({ close, loading }) => (
                <>
                    <MyButton action="cancel" variant="outline" size="default" onClick={close} disabled={loading} title="common.cancel" />
                    <MyButton
                        action="save"
                        icon={false}
                        variant="default"
                        size="default"
                        disabled={loading}
                        loading={loading}
                        title="common.confirm"
                        onClick={async () => {
                            await mutateAsync({ router_id: null });
                            close();
                        }}
                    />
                </>
            )}
        >
            <div className="space-y-2 text-center">
                <DialogTitle className="text-center">{t("client.router.unlink.title")}</DialogTitle>
                <DialogDescription className="text-center">{t("client.router.unlink.confirm")}</DialogDescription>
            </div>
        </MyDialog>
    );
}
