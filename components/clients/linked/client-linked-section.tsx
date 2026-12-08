"use client";

import { useTranslation } from "react-i18next";
import { Link2Off } from "lucide-react";
import { connectionIdentity, type LinkedClient } from "@/components/clients/linked/client-linked-type";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/helper/helper";

interface Props {
    linked: LinkedClient[];
    /** Shows that connection's client view. */
    onOpen: (clientId: string) => void;
    /** Takes the client on screen out of its linked connections. Left out when the user may not. */
    onUnlink?: () => void;
}

/**
 * The other connections of the client's customer, on the client view. Rendered only for a
 * linked client: linking the first one is an action of the view's header.
 */
export default function ClientLinkedSection({ linked, onOpen, onUnlink }: Props) {
    const { t } = useTranslation();

    return (
        <div className="border-t pt-4" data-client-linked>
            <div className="mb-2 flex min-h-9 flex-wrap items-center gap-2">
                <div className="text-md font-semibold">
                    {t("client.link.section_title")}
                    <span className="ml-1 font-normal text-muted-foreground">({linked.length})</span>
                </div>
                {onUnlink && (
                    <MyButton
                        action="edit"
                        icon={false}
                        variant="outline"
                        size="sm"
                        className="ml-auto"
                        onClick={onUnlink}
                        data-testid="client-unlink"
                    >
                        <Link2Off className="h-4 w-4" />
                        {t("client.link.unlink")}
                    </MyButton>
                )}
            </div>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {linked.map((connection) => {
                    const identity = connectionIdentity(connection);
                    const due = Number(connection.total_due ?? 0);
                    const active = Number(connection.status) === 1;
                    return (
                        <li key={connection.id} className="flex min-h-24 flex-col gap-2 rounded-lg border p-3">
                            <div className="flex items-start gap-2">
                                <div className="flex min-w-0 flex-col">
                                    <button
                                        type="button"
                                        onClick={() => onOpen(connection.id)}
                                        className="truncate text-left font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {connection.name}
                                    </button>
                                    {identity && (
                                        <span className="truncate font-mono text-xs text-muted-foreground">{identity}</span>
                                    )}
                                </div>
                                <MyBadge
                                    type={active ? "success" : "error"}
                                    variant="soft"
                                    size="sm"
                                    icon={false}
                                    className="ml-auto shrink-0"
                                >
                                    {t(active ? "common.active" : "common.inactive")}
                                </MyBadge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                                {connection.phone && (
                                    <span className="flex items-center gap-1 tabular-nums">
                                        {connection.phone}
                                        {connection.same_phone && (
                                            <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                                                {t("client.link.same_number")}
                                            </span>
                                        )}
                                    </span>
                                )}
                                {connection.package?.name && <span>{connection.package.name}</span>}
                                <span className="ml-auto tabular-nums">
                                    <span className="text-muted-foreground">{t("client.link.due")}:</span>{" "}
                                    <span className={due > 0 ? "font-semibold text-destructive" : undefined}>
                                        ৳{formatMoney(due)}
                                    </span>
                                </span>
                            </div>
                            {connection.current_address && (
                                <span className="truncate text-xs text-muted-foreground">{connection.current_address}</span>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/** Stands in for the block while only the list row is known (it says the client is linked, not to how many). */
export function ClientLinkedSkeleton() {
    return (
        <div className="border-t pt-4" aria-busy="true" data-client-linked-skeleton>
            <div className="mb-2 flex min-h-9 items-center">
                <Skeleton className="h-6 w-44" />
            </div>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <li className="flex min-h-24 flex-col gap-2 rounded-lg border p-3">
                    <Skeleton className="h-10 w-40" />
                    <Skeleton className="h-5 w-full" />
                </li>
            </ul>
        </div>
    );
}
