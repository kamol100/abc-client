"use client";

import { FC, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import useApiMutation from "@/hooks/use-api-mutation";

/** The same confirmation as the client list's Delete (with the "also from MikroTik" option). */
const ClientDeleteDialog: FC<{
    clientId: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onDeleted: () => void;
}> = ({ clientId, open, onOpenChange, onDeleted }) => {
    const { t } = useTranslation();
    const [mikrotikDelete, setMikrotikDelete] = useState(false);

    const { mutateAsync: deleteClient, isPending } = useApiMutation({
        url: mikrotikDelete ? `/clients/${clientId}?mikrotik_delete=true` : `/clients/${clientId}`,
        method: "DELETE",
        invalidateKeys: "clients",
        successMessage: "common.item_deleted_successfully",
        defaultErrorMessage: "common.delete_failed",
    });

    return (
        <MyDialog
            open={open}
            onOpenChange={(next) => {
                onOpenChange(next);
                if (!next) setMikrotikDelete(false);
            }}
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
                        onClick={async () => {
                            await deleteClient();
                            close();
                            onDeleted();
                        }}
                        disabled={loading}
                        loading={loading}
                        title={t("common.delete")}
                    />
                </>
            )}
        >
            <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                    <TriangleAlert className="h-8 w-8 text-destructive" />
                </div>
                <div className="space-y-2">
                    <DialogTitle className="text-center">{t("common.confirm_delete")}</DialogTitle>
                    <DialogDescription className="text-center">{t("client.delete_confirmation")}</DialogDescription>
                </div>
                <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox
                        checked={mikrotikDelete}
                        onCheckedChange={(checked) => setMikrotikDelete(checked === true)}
                    />
                    <span className="text-sm text-muted-foreground">{t("client.delete_mikrotik")}</span>
                </label>
            </div>
        </MyDialog>
    );
};

export default ClientDeleteDialog;
