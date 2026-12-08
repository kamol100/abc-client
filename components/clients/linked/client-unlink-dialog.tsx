"use client";

import { Link2Off, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import useApiMutation from "@/hooks/use-api-mutation";

interface Props {
    clientUuid: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/**
 * Take this client out of its linked connections (needs clients.create). The API refuses while it still
 * shares its phone number with one of them, and says with which.
 */
export default function ClientUnlinkDialog({ clientUuid, open, onOpenChange }: Props) {
    const { t } = useTranslation();

    const { mutateAsync: unlink, isPending } = useApiMutation<unknown, void>({
        url: `/clients/${encodeURIComponent(clientUuid)}/link`,
        method: "DELETE",
        invalidateKeys: "clients",
        successMessage: "client.link.unlinked",
    });

    const handleUnlink = async (close: () => void) => {
        try {
            await unlink();
            close();
        } catch {
            // The reason is already on screen (toast); the dialog stays open.
        }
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
                    {/* The spinner takes the icon's place, so the button keeps its width. */}
                    <MyButton
                        action="edit"
                        variant="default"
                        size="default"
                        onClick={() => handleUnlink(close)}
                        disabled={loading}
                        data-testid="client-unlink-confirm"
                    >
                        {loading ? <Loader2 className="animate-spin" aria-hidden /> : <Link2Off aria-hidden />}
                        {t("client.link.unlink")}
                    </MyButton>
                </>
            )}
        >
            <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                    <Link2Off className="h-8 w-8 text-foreground" />
                </div>
                <div className="space-y-2">
                    <DialogTitle className="text-center">{t("client.link.unlink_title")}</DialogTitle>
                    <DialogDescription className="text-center">{t("client.link.unlink_description")}</DialogDescription>
                </div>
            </div>
        </MyDialog>
    );
}
