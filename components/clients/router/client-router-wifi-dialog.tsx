"use client";

import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Wifi } from "lucide-react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useFetch } from "@/app/actions";
import FormBuilder from "@/components/form-builder/form-builder";
import type { FieldConfig } from "@/components/form-builder/types";
import type { RouterWifi } from "@/components/clients/router/client-router-type";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";

const PLAIN_TEXT = /^[\x20-\x7E]*$/;

/**
 * A new Wi-Fi name, a new password, or both. Only what changed is sent; nothing changed is an error.
 * The limits are the Wi-Fi standard's: a name up to 32 characters, a password of 8 to 63.
 */
export const routerWifiSchema = (networks: RouterWifi[]) =>
    z
        .object({
            network: z.string().optional(),
            ssid: z
                .string()
                .trim()
                .max(32, { message: "client.router.errors.ssid_length" })
                .regex(PLAIN_TEXT, { message: "client.router.errors.plain_text" })
                .optional(),
            password: z
                .string()
                .regex(PLAIN_TEXT, { message: "client.router.errors.plain_text" })
                .refine((value) => value === "" || (value.length >= 8 && value.length <= 63), {
                    message: "client.router.errors.password_length",
                })
                .optional(),
        })
        .superRefine((values, context) => {
            const wifi = pickNetwork(networks, values.network);
            const nameChanged = !!values.ssid && values.ssid !== (wifi?.ssid ?? "");
            if (!nameChanged && !values.password) {
                context.addIssue({ code: "custom", path: ["ssid"], message: "client.router.errors.nothing_to_change" });
            }
            if (values.password && wifi && !wifi.can_set_password) {
                context.addIssue({ code: "custom", path: ["password"], message: "client.router.errors.password_unsupported" });
            }
        });

const pickNetwork = (networks: RouterWifi[], value?: string): RouterWifi | undefined =>
    networks.find((wifi) => String(wifi.network) === String(value)) ?? networks[0];

/** The request body: the chosen network, and only the name and password that changed. */
export function routerWifiPayload(
    networks: RouterWifi[],
    values: { network?: string; ssid?: string; password?: string },
): { network?: number; ssid?: string; password?: string } {
    const wifi = pickNetwork(networks, values.network);
    const ssid = values.ssid?.trim();

    return {
        ...(wifi ? { network: wifi.network } : {}),
        ...(ssid && ssid !== (wifi?.ssid ?? "") ? { ssid } : {}),
        ...(values.password ? { password: values.password } : {}),
    };
}

interface Props {
    /** Where the change is sent (PUT): the staff route of a client, or the client portal's own. */
    url: string;
    /** The router query to read again after the change. */
    invalidateKey: readonly unknown[];
    networks: RouterWifi[];
    disabled?: boolean;
    /** Help line under the title; the client portal has its own wording. */
    description?: string;
}

/** "Change Wi-Fi" on a client's router: for staff (client-routers.wifi) and for the client in its portal. */
export default function ClientRouterWifiDialog({ url, invalidateKey, networks, disabled, description = "client.router.wifi.help" }: Props) {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const schema = useMemo(() => routerWifiSchema(networks), [networks]);

    const fields: FieldConfig[] = [
        ...(networks.length > 1
            ? [
                  {
                      type: "radio",
                      name: "network",
                      label: { labelText: "client.router.wifi.network" },
                      options: networks.map((wifi) => ({
                          label: wifi.ssid ?? String(wifi.network),
                          value: String(wifi.network),
                      })),
                      direction: "row",
                      className: "col-span-full",
                  } satisfies FieldConfig,
              ]
            : []),
        {
            type: "text",
            name: "ssid",
            label: { labelText: "client.router.wifi.name" },
            placeholder: "client.router.wifi.name_placeholder",
        },
        {
            type: "password",
            name: "password",
            label: { labelText: "client.router.wifi.password" },
            placeholder: "client.router.wifi.password_placeholder",
        },
    ];

    return (
        <MyDialog
            size="md"
            title="client.router.wifi.title"
            description={description}
            trigger={
                <MyButton action="edit" icon={false} variant="outline" size="sm" disabled={disabled || networks.length === 0}>
                    <Wifi className="h-4 w-4" />
                    <span>{t("client.router.wifi.change")}</span>
                </MyButton>
            }
        >
            <FormBuilder
                formSchema={fields}
                schema={schema}
                mode="create"
                data={{ network: String(networks[0]?.network ?? ""), ssid: networks[0]?.ssid ?? "", password: "" }}
                successMessage="client.router.sent"
                submitTitle="client.router.wifi.save"
                reserveErrorSpace
                onSubmit={async (values) => {
                    const result = await useFetch({
                        url,
                        method: "PUT",
                        data: routerWifiPayload(networks, values as { network?: string; ssid?: string; password?: string }),
                    });
                    if (!result?.success) throw result;
                    void queryClient.invalidateQueries({ queryKey: invalidateKey });
                    return result.data;
                }}
            />
        </MyDialog>
    );
}
