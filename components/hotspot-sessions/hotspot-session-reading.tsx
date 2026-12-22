"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import useApiMutation from "@/hooks/use-api-mutation";
import MyButton from "@/components/my-button";
import MyTooltip from "@/components/my-tooltip";
import { useMonitoringFormat } from "@/components/monitoring/monitoring-format";
import { oldestReading, type HotspotSessionZone } from "@/components/hotspot-sessions/hotspot-session-type";

type RoutersBehind = { routers_behind?: Array<{ network: string; message: string }> };

/** How fresh the list is, in words. Its own row on a phone; one fixed line, so nothing moves when it changes. */
export const HotspotSessionReadingText: FC<{ zones: HotspotSessionZone[]; isLoading: boolean }> = ({ zones, isLoading }) => {
    const { t } = useTranslation();
    const { relative } = useMonitoringFormat();
    const silent = zones.filter((zone) => zone.router_error);
    const readAt = oldestReading(zones);

    if (isLoading || zones.length === 0) {
        // Keeps the line's height while the zones load, and when there is no zone to read.
        return <span className="block h-4 min-w-[190px]" aria-hidden="true" />;
    }

    if (silent.length > 0) {
        return (
            <MyTooltip
                content={
                    <span className="flex flex-col gap-1">
                        {silent.map((zone) => (
                            <span key={zone.id}>
                                {zone.name}: {zone.router_error}
                            </span>
                        ))}
                    </span>
                }
            >
                <span className="theme-tone-warning block min-w-[190px] whitespace-nowrap text-xs">
                    {t("hotspot.session.reading.no_answer", { count: silent.length })}
                </span>
            </MyTooltip>
        );
    }

    return (
        <span className="block min-w-[190px] whitespace-nowrap text-xs text-muted-foreground">
            {readAt ? t("hotspot.session.reading.read", { when: relative(readAt) }) : t("hotspot.session.reading.never")}
        </span>
    );
};

/** Reads the routers now, without waiting for the next minute. */
export const HotspotSessionRefresh: FC = () => {
    const { t } = useTranslation();
    const { mutate: refresh, isPending } = useApiMutation<{ data?: RoutersBehind }>({
        url: "/hotspot-sessions/refresh",
        method: "POST",
        invalidateKeys: "hotspot-sessions",
        onSuccess: (response) => {
            const behind = response?.data?.routers_behind ?? [];
            if (behind.length > 0) {
                toast.warning(t("hotspot.session.reading.refresh_warning", { routers: behind.map((router) => router.network).join(", ") }));
            } else {
                toast.success(t("hotspot.session.reading.refresh_done"));
            }
        },
    });

    return (
        <MyButton
            action="sync"
            variant="outline"
            size="icon"
            tooltip="hotspot.session.reading.refresh"
            aria-label={t("hotspot.session.reading.refresh")}
            loading={isPending}
            disabled={isPending}
            onClick={() => refresh(undefined)}
        />
    );
};
