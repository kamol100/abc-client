"use client";

import { Power } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import useApiMutation from "@/hooks/use-api-mutation";

interface Props {
    /** Where the request is sent (POST): the staff route of a client, or the client portal's own. */
    url: string;
    /** The router query to read again afterwards. */
    invalidateKey: string;
    disabled?: boolean;
    /** The question's second line; the client portal has its own wording. */
    confirmText?: string;
}

/**
 * "Reboot" on a client's router, for staff (client-routers.reboot) and for the client in its portal:
 * asks first, the internet drops for a minute.
 */
export default function ClientRouterRebootDialog({ url, invalidateKey, disabled, confirmText = "client.router.reboot.confirm" }: Props) {
    const { t } = useTranslation();
    const { mutateAsync, isPending } = useApiMutation({
        url,
        method: "POST",
        invalidateKeys: invalidateKey,
        successMessage: "client.router.sent",
    });

    return (
        <MyDialog
            size="sm"
            loading={isPending}
            trigger={
                <MyButton action="edit" icon={false} variant="outline" size="sm" disabled={disabled}>
                    <Power className="h-4 w-4" />
                    <span>{t("client.router.reboot.button")}</span>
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
                            await mutateAsync();
                            close();
                        }}
                    />
                </>
            )}
        >
            <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                    <Power className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-2">
                    <DialogTitle className="text-center">{t("client.router.reboot.title")}</DialogTitle>
                    <DialogDescription className="text-center">{t(confirmText)}</DialogDescription>
                </div>
            </div>
        </MyDialog>
    );
}
