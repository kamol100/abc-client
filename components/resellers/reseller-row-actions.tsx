"use client";

import { FC } from "react";
import { Row } from "@tanstack/react-table";
import { ArrowLeftRight, Edit, Eye, Settings, ShieldCheck, Trash2, TriangleAlert, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions, useSettings } from "@/context/app-provider";
import { MyDialog } from "@/components/my-dialog";
import MyButton from "@/components/my-button";
import { resolveScope } from "@/components/tenant-switcher";
import useApiMutation from "@/hooks/use-api-mutation";
import { useStartImpersonation } from "@/hooks/use-start-impersonation";
import {
    DialogDescription,
    DialogTitle,
} from "@/components/ui/dialog";
import { ResellerRow } from "@/components/resellers/reseller-type";
import { ResellerSettingsDialog } from "@/components/resellers/reseller-settings-dialog";
import { ResellerWalletRechargeDialog } from "@/components/resellers/reseller-wallet-recharge";
import { RowActions, type RowAction, type RowDialogState } from "@/components/data-table/row-actions/row-actions";

type Props = {
    row: Row<ResellerRow>;
};

/**
 * A reseller row's actions. Shown as a ⋯ menu or as icons (⚙ → Row actions on the
 * resellers list). Each dialog is mounted only while open.
 */
const ResellerRowActions: FC<Props> = ({ row }) => {
    const { hasPermission } = usePermissions();
    const { settings } = useSettings();
    const { impersonate, switching } = useStartImpersonation();
    const reseller = row.original;
    const resellerId = reseller.id;
    const userUuid = reseller.user?.uuid;
    const canSwitchToReseller =
        resolveScope(settings?.roles) !== "reseller" &&
        hasPermission("impersonate.start") &&
        Boolean(resellerId && userUuid);

    const actions: RowAction[] = [
        {
            key: "view",
            label: "reseller.actions.view",
            icon: Eye,
            permitted: hasPermission("resellers.show") || hasPermission("resellers.edit"),
            href: `/resellers/view/${reseller.id}`,
        },
        {
            key: "edit",
            label: "reseller.actions.edit",
            icon: Edit,
            permitted: hasPermission("resellers.edit"),
            href: `/resellers/edit/${reseller.id}`,
        },
        {
            key: "permissions",
            label: "reseller.actions.permissions",
            icon: ShieldCheck,
            permitted: hasPermission("permissions.access") && hasPermission("resellers.edit"),
            href: `/permissions/${reseller.id}?type=reseller`,
        },
        {
            key: "wallet_recharge",
            label: "reseller.actions.wallet_recharge",
            icon: Wallet,
            permitted: hasPermission("reseller-wallet.recharge") || hasPermission("wallets.edit"),
            visible: Boolean(reseller.wallet?.id),
            dialog: (state) => <ResellerWalletRechargeDialog reseller={reseller} {...state} />,
        },
        {
            key: "switch_scope",
            label: "reseller.actions.switch_scope",
            icon: ArrowLeftRight,
            // Scope and the reseller's login user: the same for the user, but the login depends on the row.
            permitted: resolveScope(settings?.roles) !== "reseller" && hasPermission("impersonate.start"),
            visible: canSwitchToReseller,
            disabled: switching,
            // As before: the menu stays open while the switch runs.
            keepMenuOpen: true,
            onSelect: () => {
                if (!resellerId || !userUuid) return;
                void impersonate({ id: resellerId, userUuid }, "reseller");
            },
        },
        {
            key: "settings",
            label: "reseller.actions.settings",
            icon: Settings,
            permitted: hasPermission("resellers.settings"),
            dialog: (state) => <ResellerSettingsDialog reseller={reseller} {...state} />,
        },
        {
            key: "delete",
            label: "common.delete",
            icon: Trash2,
            danger: true,
            permitted: hasPermission("resellers.delete"),
            dialog: (state) => <ResellerDeleteDialog resellerId={reseller.id} {...state} />,
        },
    ];

    return <RowActions actions={actions} defaultStyle="dropdown" />;
};

/** Confirms deleting a reseller. */
function ResellerDeleteDialog({ resellerId, open, onOpenChange }: { resellerId: ResellerRow["id"] } & RowDialogState) {
    const { t } = useTranslation();

    const { mutateAsync: deleteReseller, isPending: isDeleting } = useApiMutation({
        url: `/resellers/${resellerId}`,
        method: "DELETE",
        invalidateKeys: "resellers",
        successMessage: "common.item_deleted_successfully",
        defaultErrorMessage: "common.delete_failed",
    });

    const handleDelete = async (close: () => void) => {
        await deleteReseller();
        close();
    };

    return (
        <MyDialog
            open={open}
            onOpenChange={onOpenChange}
            size="sm"
            loading={isDeleting}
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
                        title={t("common.delete")}
                    />
                </>
            )}
        >
            <div className="flex flex-col items-center text-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                    <TriangleAlert className="h-8 w-8 text-destructive" />
                </div>
                <div className="space-y-2">
                    <DialogTitle className="text-center">
                        {t("common.confirm_delete")}
                    </DialogTitle>
                    <DialogDescription className="text-center">
                        {t("reseller.delete_confirmation")}
                    </DialogDescription>
                </div>
            </div>
        </MyDialog>
    );
}

export default ResellerRowActions;
