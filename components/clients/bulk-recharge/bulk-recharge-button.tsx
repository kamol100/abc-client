"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { usePermissions } from "@/context/app-provider";

// Loaded on the first click; the button is in the toolbar from the first render.
const BulkRechargeDialog = dynamic(() => import("@/components/clients/bulk-recharge/bulk-recharge-dialog"), {
    ssr: false,
});

/**
 * A reseller's staff who may recharge its clients at once. The permission belongs to a reseller
 * only: the API never counts the company's staff as holding it.
 */
export function useCanBulkRecharge(): boolean {
    const { hasPermission } = usePermissions();
    return hasPermission("clients.bulk-recharge");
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
