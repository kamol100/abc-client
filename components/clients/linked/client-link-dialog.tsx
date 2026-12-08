"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useFetch } from "@/app/actions";
import FormBuilder from "@/components/form-wrapper/form-builder";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import { MyDialog } from "@/components/my-dialog";

export const ClientLinkSchema = z.object({
    client: z
        .string({ required_error: "client.link.errors.client", invalid_type_error: "client.link.errors.client" })
        .uuid({ message: "client.link.errors.client" }),
});

const LINK_FIELDS: FieldConfig[] = [
    {
        type: "dropdown",
        name: "client",
        label: { labelText: "client.link.connection", mandatory: true },
        placeholder: "client.link.connection_placeholder",
        // The user's own clients: the API links only connections of one owner. The API names a
        // client by its uuid, so that is the option's value.
        api: "/dropdown-clients",
        valueMapping: { idKey: "uuid", labelKey: "name" },
    },
];

interface Props {
    client: { name?: string | null };
    clientUuid: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/**
 * Link this client to another connection of the same customer (needs clients.create). Everything already
 * linked to either of the two ends up linked together.
 */
export default function ClientLinkDialog({ client, clientUuid, open, onOpenChange }: Props) {
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    return (
        <MyDialog
            size="xl"
            title="client.link.title"
            titleValues={{ name: client.name ?? "" }}
            open={open}
            onOpenChange={onOpenChange}
        >
            <p className="mb-4 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">{t("client.link.help")}</p>
            <FormBuilder
                formSchema={LINK_FIELDS}
                schema={ClientLinkSchema}
                mode="create"
                successMessage="client.link.linked"
                submitTitle={t("client.link.submit")}
                onSubmit={async (payload) => {
                    const result = await useFetch({
                        url: `/clients/${encodeURIComponent(clientUuid)}/link`,
                        method: "POST",
                        data: { client: String(payload.client) },
                    });
                    if (!result?.success) throw result;
                    void queryClient.invalidateQueries({ queryKey: ["clients"] });
                    return result.data;
                }}
            />
        </MyDialog>
    );
}
