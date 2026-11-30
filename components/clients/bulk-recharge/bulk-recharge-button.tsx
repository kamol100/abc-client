"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { usePermissions, useProfile } from "@/context/app-provider";

// Loaded on the first click; the button is in the toolbar from the first render.
const BulkRechargeDialog = dynamic(() => import("@/components/clients/bulk-recharge/bulk-recharge-dialog"), {
    ssr: false,
});

/** Who may recharge a client: the same permissions as the row action, and the API accepts each. */
export const RECHARGE_PERMISSIONS = [
    "clients.wallet-recharge",
    "clients.advanced-payment",
    "client-wallet.recharge",
    "wallets.access",
] as const;

/** A reseller's staff who may recharge its clients. */
export function useCanBulkRecharge(): boolean {
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    return Boolean(profile?.reseller) && RECHARGE_PERMISSIONS.some((permission) => hasPermission(permission));
}

/** Client list toolbar: opens the reseller's bulk recharge. */
export default function BulkRechargeButton() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [loaded, setLoaded] = useState(false);

    return (
        <>
            <MyButton
                size="icon"
                variant="outline"
                className="shrink-0"
                tooltip="client.bulk_recharge.button"
                aria-label={t("client.bulk_recharge.button")}
                onClick={() => {
                    setLoaded(true);
                    setOpen(true);
                }}
            >
                <Zap className="h-4 w-4" />
            </MyButton>
            {loaded && <BulkRechargeDialog open={open} onOpenChange={setOpen} />}
        </>
    );
}
