"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { FilePlus2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import usePageSettled from "@/hooks/use-page-settled";
import { toNumber } from "@/lib/helper/helper";

// Loaded on the first click; the button itself is in the toolbar from the first render.
const MissingInvoiceDialog = dynamic(() => import("@/components/invoices/missing-invoice-dialog"), {
    ssr: false,
});

/** The dialog's list and the button's count share this key, so creating invoices refreshes both. */
export const MISSING_INVOICES_KEY = "invoices-missing";

const COUNT_STALE_MS = 5 * 60 * 1000;
const BADGE_MAX = 99;

type MissingInvoiceCount = { month: string; count: number };

/**
 * How many clients have no invoice this month. Asked only after the page's own
 * requests have finished, so the client list never waits for it.
 */
function useMissingInvoiceCount(): number {
    const pageSettled = usePageSettled();
    const { data } = useApiQuery<ApiResponse<MissingInvoiceCount>>({
        queryKey: [MISSING_INVOICES_KEY, "count"],
        url: "invoices/missing",
        params: { count_only: 1 },
        pagination: false,
        enabled: pageSettled,
        staleTime: COUNT_STALE_MS,
        retry: false,
    });

    return Math.max(0, Math.trunc(toNumber(data?.data?.count)));
}

/** Toolbar button that opens the "clients with no invoice this month" dialog. */
export default function MissingInvoiceButton() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const count = useMissingInvoiceCount();
    const label = count > 0 ? t("invoice.missing.button_count", { count }) : t("invoice.missing.button");

    return (
        <>
            <MyButton
                size="icon"
                variant="outline"
                className="relative shrink-0"
                // A plain string would be looked up as a translation key again.
                tooltip={count > 0 ? <span>{label}</span> : "invoice.missing.button"}
                aria-label={label}
                onClick={() => {
                    setLoaded(true);
                    setOpen(true);
                }}
            >
                <FilePlus2 className="h-4 w-4" />
                {/* Sits on the corner of the button, so the toolbar does not move when the count arrives. */}
                {count > 0 && (
                    <span
                        className="pointer-events-none absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium tabular-nums text-primary-foreground"
                        data-testid="missing-invoice-count"
                        aria-hidden
                    >
                        {count > BADGE_MAX ? `${BADGE_MAX}+` : count}
                    </span>
                )}
            </MyButton>
            {loaded && <MissingInvoiceDialog open={open} onOpenChange={setOpen} />}
        </>
    );
}
