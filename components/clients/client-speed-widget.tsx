"use client";

import { FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Upload, Download, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { ClientSpeed } from "@/components/clients/client-type";
import { cn } from "@/lib/utils";

/** The router reports a one-second rate, so asking more often than this shows nothing new. */
export const CLIENT_SPEED_REFRESH_MS = 1_000;

/** Staff client view: how long the speed stays live before it waits for a click. */
export const CLIENT_SPEED_LIVE_MS = 30_000;

// Fixed width and tabular digits: the value changes every second and must not move the row.
const badgeClass = "w-[6.5rem] shrink-0 justify-center gap-1 whitespace-nowrap px-1.5 text-xs tabular-nums";
// Side by side where the card has room, one above the other where it has not: never cut off by the card.
const badgesClass = "flex min-w-0 flex-wrap items-center gap-1.5";

interface Props {
    clientId?: string;
    url?: string;
    /**
     * Stop asking the router after `CLIENT_SPEED_LIVE_MS` and show a refresh button; a click reads live
     * again for the same time. Without it the speed stays live for as long as the page is open.
     */
    autoPause?: boolean;
}

const ClientSpeedWidget: FC<Props> = ({ clientId, url, autoPause = false }) => {
    const { t } = useTranslation();
    const speedUrl = url ?? `clients-speed/${clientId ?? ""}`;
    const [paused, setPaused] = useState(false);
    // Each click on the refresh button starts a new live period.
    const [period, setPeriod] = useState(0);

    useEffect(() => {
        if (!autoPause) return;
        const timer = setTimeout(() => setPaused(true), CLIENT_SPEED_LIVE_MS);
        return () => clearTimeout(timer);
    }, [autoPause, period]);

    const { data, isLoading, refetch } = useApiQuery<ApiResponse<ClientSpeed>>({
        queryKey: ["client-speed", speedUrl],
        url: speedUrl,
        pagination: false,
        enabled: Boolean(url) || Boolean(clientId),
        // A hidden tab stops asking; React Query also never starts a new read while one is still out.
        refetchInterval: () =>
            paused || (typeof document !== "undefined" && document.hidden) ? false : CLIENT_SPEED_REFRESH_MS,
        refetchIntervalInBackground: false,
        retry: 0,
    });

    const speed = data?.data;

    const resume = () => {
        setPaused(false);
        setPeriod((current) => current + 1);
        void refetch();
    };

    // Always in the row (hidden while live), so the badges never move when it shows.
    const resumeButton = autoPause ? (
        <button
            type="button"
            onClick={resume}
            disabled={!paused}
            aria-hidden={!paused}
            title={t("client.speed.resume")}
            aria-label={t("client.speed.resume")}
            data-testid="client-speed-resume"
            className={cn(
                "inline-flex size-[22px] shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                !paused && "invisible",
            )}
        >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        </button>
    ) : null;

    // The same badges while loading, so the row keeps its height when the first reading arrives.
    if (isLoading) {
        return (
            <div className="flex min-w-0 items-center gap-1.5" aria-busy="true">
                <div className={badgesClass}>
                    <Badge variant="secondary" className={cn(badgeClass, "animate-pulse")} aria-hidden>&nbsp;</Badge>
                    <Badge variant="secondary" className={cn(badgeClass, "animate-pulse")} aria-hidden>&nbsp;</Badge>
                </div>
                {resumeButton}
            </div>
        );
    }

    return (
        <div className="flex min-w-0 items-center gap-1.5" data-paused={paused ? "true" : undefined}>
            {/* Dimmed while paused: the figures are the last reading, not the speed now. */}
            <div className={cn(badgesClass, paused && "opacity-60")} title={paused ? t("client.speed.paused") : undefined}>
                <Badge variant="secondary" className={badgeClass} aria-label={t("client.speed.upload")}>
                    <Upload className="h-3 w-3 shrink-0" aria-hidden />
                    {speed?.upload_speed ?? "—"}
                </Badge>
                <Badge variant="secondary" className={badgeClass} aria-label={t("client.speed.download")}>
                    <Download className="h-3 w-3 shrink-0" aria-hidden />
                    {speed?.download_speed ?? "—"}
                </Badge>
            </div>
            {resumeButton}
        </div>
    );
};

export default ClientSpeedWidget;
