"use client";

import Card from "@/components/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions, useProfile, useSettings } from "@/context/app-provider";
import { cn } from "@/lib/utils";

/** Row heights (px) of the three info cards in ClientBasicView: a text row is 32, the SMS icon row 33, a row with a badge or icon buttons 34. */
const BASIC_ROWS = [32, 34, 32, 32, 32, 32, 32, 32];
const BILLING_ROWS = [32, 32, 32, 32, 32, 32, 32, 32, 33];
const SERVER_ROWS = [34, 34, 32, 32, 32, 32, 34, 32, 32];

const ROW_CLASS: Record<number, string> = { 32: "h-8", 33: "h-[33px]", 34: "h-[34px]" };

/** How many icon buttons the header of ClientView shows for this user (same rules as its JSX). */
function useHeaderButtonCount(): number {
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const { settings } = useSettings();
    const canLock = (settings.roles ?? []).some((role) => role === "Admin" || role === "Super Admin");

    return [
        hasPermission("invoices.pay"),
        hasPermission("clients.edit"),
        hasPermission("clients.switch.reseller") && !profile?.reseller,
        true, // reset session
        true, // change package
        hasPermission("clients.map.add"),
        hasPermission("tickets.create"),
        hasPermission("invoices.create"),
        hasPermission("sms-send.access"),
        canLock,
        true, // ping
        true, // open device
    ].filter(Boolean).length;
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
    variant?: "page" | "overlay";
}) {
    const buttonCount = useHeaderButtonCount();

    return (
        <div className={cn("space-y-6", variant === "page" && "overflow-auto pr-3")} aria-busy="true">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                    {variant === "page" && <Skeleton className="h-9 w-9 shrink-0 rounded-md" />}
                    {/* As high as the title's line. */}
                    <Skeleton className="h-7 w-28" />
                    <Skeleton className="h-[22px] w-14 rounded-full" />
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2 sm:ml-auto">
                    {Array.from({ length: buttonCount }).map((_, index) => (
                        <Skeleton key={index} className="h-9 w-9 rounded-md" />
                    ))}
                </div>
            </div>

            <div className="w-full">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <InfoCardSkeleton rows={BASIC_ROWS} withAction />
                    <InfoCardSkeleton rows={BILLING_ROWS} />
                    <InfoCardSkeleton rows={SERVER_ROWS} />
                </div>
            </div>
        </div>
    );
}
