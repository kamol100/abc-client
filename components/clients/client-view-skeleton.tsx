"use client";

import { CLIENT_INFO_ROWS, ClientInfoCardSkeleton } from "@/components/clients/client-info-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientViewSettingsContext, usePermissions } from "@/context/app-provider";
import ClientViewFrame, { type ClientViewVariant } from "@/components/clients/workspace/client-view-frame";
import {
    CLIENT_VIEW_DEVICE_BUTTONS,
    useClientViewActionKeys,
} from "@/components/clients/workspace/client-view-action-keys";
import { cn } from "@/lib/utils";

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
                    <ClientInfoCardSkeleton rows={CLIENT_INFO_ROWS.basic} />
                    <ClientInfoCardSkeleton rows={CLIENT_INFO_ROWS.billing} />
                    <ClientInfoCardSkeleton
                        rows={CLIENT_INFO_ROWS.server}
                        action={<Skeleton className="h-[22px] w-32 rounded-md" />}
                    />
                </div>
            </div>
        </ClientViewFrame>
    );
}
