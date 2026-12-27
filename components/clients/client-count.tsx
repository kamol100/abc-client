"use client";

import DisplayCount from "@/components/display-count";
import {
    ClientActivity,
    ClientActivitySchema,
} from "@/components/clients/client-type";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";
import { useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toNumber } from "@/lib/helper/helper";
import { Ban, Wifi, WifiOff, X } from "lucide-react";

const DEFAULT_ACTIVITY: ClientActivity = {
    total: 0,
    online: 0,
    offline: 0,
    disabled: 0,
};

export type ClientActivityFilter = "online" | "offline" | "disabled";

interface ActivityItemProps {
    label: string;
    icon: ReactNode;
    value: number;
    valueClassName?: string;
    pending: boolean;
    active: boolean;
    onSelect?: () => void;
}

// Text decoration does not reach inline-flex children, so each text part underlines itself.
const HOVER_UNDERLINE = "underline-offset-4 group-hover:underline group-focus-visible:underline";

function CountValue({
    amount,
    className,
    pending,
}: {
    amount: number;
    className?: string;
    pending: boolean;
}) {
    return (
        <span className="inline-flex h-5 items-center justify-center">
            {pending ? (
                <Skeleton className="h-4 w-6" />
            ) : (
                <DisplayCount
                    amount={amount}
                    className={cn("font-semibold tabular-nums", className)}
                />
            )}
        </span>
    );
}

function ActivityItem({
    label,
    icon,
    value,
    valueClassName,
    pending,
    active,
    onSelect,
}: ActivityItemProps) {
    const underline = cn(HOVER_UNDERLINE, active && "underline");

    if (!onSelect) {
        return (
            <div className="flex h-5 shrink-0 items-center gap-1.5 text-sm" title={label}>
                <span className="inline-flex shrink-0 md:hidden" aria-label={label}>
                    {icon}
                </span>
                <span className="hidden text-muted-foreground md:inline">{label}</span>
                <CountValue amount={value} className={valueClassName} pending={pending} />
            </div>
        );
    }

    return (
        <button
            type="button"
            className="group flex h-5 shrink-0 cursor-pointer items-center gap-1.5 rounded-sm text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={onSelect}
        >
            <span className="inline-flex shrink-0 md:hidden">{icon}</span>
            <span
                className={cn(
                    "hidden md:inline",
                    active ? "text-foreground" : "text-muted-foreground",
                    underline,
                )}
            >
                {label}
            </span>
            <CountValue amount={value} className={cn(valueClassName, underline)} pending={pending} />
        </button>
    );
}

interface ClientCountProps {
    /** The client list's filters, so the counts follow the filtered list. */
    params?: Record<string, string>;
    /** The selected count filter. Clicking it again clears it. */
    selected?: ClientActivityFilter | null;
    onSelect?: (filter: ClientActivityFilter | null) => void;
}

export default function ClientCount({ params, selected = null, onSelect }: ClientCountProps) {
    const { t } = useTranslation();
    const selectHandler = (filter: ClientActivityFilter) =>
        onSelect ? () => onSelect(selected === filter ? null : filter) : undefined;

    const { data, isLoading, isFetching, isError } = useApiQuery<ApiResponse<unknown>>({
        queryKey: ["client-activity"],
        url: "client-activity",
        params,
        pagination: false,
    });

    const activity = useMemo(() => {
        const parsed = ClientActivitySchema.safeParse(data?.data);
        return parsed.success ? parsed.data : null;
    }, [data?.data]);

    const pending = (isLoading || isFetching) && !activity;

    if (isError && !activity) return null;

    const counts = activity ?? DEFAULT_ACTIVITY;
    const offlineCount = Math.max(
        0,
        toNumber(counts.total) - (toNumber(counts.online) + toNumber(counts.disabled)),
    );

    return (
        <div
            data-testid="client-activity"
            className="flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1"
        >
            <span className="inline-flex h-5 shrink-0 items-center gap-1 text-sm md:hidden">
                <span>{t("client.title_plural")}</span>
                <span className="inline-flex items-center font-semibold tabular-nums">
                    (<CountValue amount={toNumber(counts.total)} pending={pending} />)
                </span>
            </span>
            <ActivityItem
                label={t("client.activity.online")}
                icon={<Wifi className="h-4 w-4 theme-tone-success" />}
                value={counts.online}
                valueClassName="theme-tone-success"
                pending={pending}
                active={selected === "online"}
                onSelect={selectHandler("online")}
            />
            <ActivityItem
                label={t("client.activity.offline")}
                icon={<WifiOff className="h-4 w-4 text-destructive" />}
                value={offlineCount}
                valueClassName="text-destructive"
                pending={pending}
                active={selected === "offline"}
                onSelect={selectHandler("offline")}
            />
            <ActivityItem
                label={t("client.activity.disabled")}
                icon={<Ban className="h-4 w-4 text-muted-foreground" />}
                value={counts.disabled}
                valueClassName="text-muted-foreground"
                pending={pending}
                active={selected === "disabled"}
                onSelect={selectHandler("disabled")}
            />
            {onSelect && (
                // Always rendered so the row keeps its width; only shown while a filter is on.
                <button
                    type="button"
                    className={cn(
                        "-ml-2 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                        !selected && "invisible",
                    )}
                    title={t("common.clear")}
                    aria-label={t("common.clear")}
                    aria-hidden={!selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => onSelect(null)}
                >
                    <X className="h-3.5 w-3.5" />
                </button>
            )}
        </div>
    );
}
