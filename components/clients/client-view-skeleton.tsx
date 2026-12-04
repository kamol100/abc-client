"use client";

import Card from "@/components/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientViewSettingsContext, usePermissions } from "@/context/app-provider";
import ClientViewFrame, { type ClientViewVariant } from "@/components/clients/workspace/client-view-frame";
import {
    CLIENT_VIEW_DEVICE_BUTTONS,
    useClientViewActionKeys,
} from "@/components/clients/workspace/client-view-action-keys";
import { cn } from "@/lib/utils";

/** Row heights (px) of the three info cards in ClientBasicView: a text row is 32, the SMS icon row 33, a row with a badge or icon buttons 34. */
const BASIC_ROWS = [32, 34, 32, 32, 32, 32, 32, 32];
const BILLING_ROWS = [32, 32, 32, 32, 32, 32, 32, 32, 33];
const SERVER_ROWS = [34, 34, 32, 32, 32, 32, 34, 32, 32];

const ROW_CLASS: Record<number, string> = {
    32: "h-8",
    33: "h-[33px]",
    34: "h-[34px]",
};

/** How many buttons the header of ClientView shows for this user: `named` carry a name, `icons` do not. */
function useHeaderButtons(): { named: number; icons: number } {
    const { main, others } = useClientViewActionKeys();
    const labelled = useClientViewSettingsContext()?.clientView.button_style === "labels";

    // Labelled buttons: the main ones carry a name and the others are behind one "more" button.
    if (labelled)
        return {
            named: main.length,
            icons: CLIENT_VIEW_DEVICE_BUTTONS + (others.length > 0 ? 1 : 0),
        };
    return {
        named: 0,
        icons: main.length + others.length + CLIENT_VIEW_DEVICE_BUTTONS,
    };
}

function InfoCardSkeleton({ rows, withAction = false }: { rows: number[]; withAction?: boolean }) {
    return (
        <Card className="overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b bg-[hsl(var(--table-header))] px-3 py-2.5">
                <Skeleton className="h-6 w-40" />
                {withAction && <Skeleton className="h-7 w-7 rounded" />}
            </div>
            <div className="px-3 py-3">
                {rows.map((height, index) => (
                    <div key={index} className={cn("flex items-center gap-2", ROW_CLASS[height])}>
                        <Skeleton className="h-4 w-24 shrink-0" />
                        <Skeleton className="h-4 w-1 shrink-0" />
                        <Skeleton className="h-4 w-24" />
                    </div>
                ))}
            </div>
        </Card>
    );
}

/**
 * Shown in the modal / drawer while the code of ClientView downloads. It has the size of the view's
 * header and info cards, so the view takes its place without moving anything.
 * (Once the code is there, ClientView shows its own loading state: the real cards with placeholder values.)
 */
export default function ClientViewSkeleton({
    variant = "page",
}: {
    /** "overlay": no back button and no own scroll, as in ClientView. */
    variant?: ClientViewVariant;
}) {
    const buttons = useHeaderButtons();
    const { hasPermission } = usePermissions();

    return (
        <ClientViewFrame
            variant={variant}
            aria-busy="true"
            header={
                <>
                    <div className="flex min-h-9 shrink-0 items-center gap-3">
                        {variant === "page" && <Skeleton className="h-9 w-9 shrink-0 rounded-md" />}
                        <Skeleton className="h-9 w-[7.25rem] rounded-md" />
                    </div>
                    {hasPermission("clients.access") && (
                        <div className="min-w-0 flex-1 basis-64">
                            <Skeleton className="h-9 w-full rounded-md" />
                        </div>
                    )}
                    <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2">
                        {Array.from({ length: buttons.named }).map((_, index) => (
                            <Skeleton key={`named-${index}`} className="h-9 w-[5.5rem] rounded-md" />
                        ))}
                        {Array.from({ length: buttons.icons }).map((_, index) => (
                            <Skeleton key={index} className="h-9 w-9 rounded-md" />
                        ))}
                    </div>
                </>
            }
        >
            <div className="w-full">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <InfoCardSkeleton rows={BASIC_ROWS} withAction />
                    <InfoCardSkeleton rows={BILLING_ROWS} />
                    <InfoCardSkeleton rows={SERVER_ROWS} />
                </div>
            </div>
        </ClientViewFrame>
    );
}
