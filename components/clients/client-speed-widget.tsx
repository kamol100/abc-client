"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { Upload, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { ClientSpeed } from "@/components/clients/client-type";
import { cn } from "@/lib/utils";

/** The router reports a one-second rate, so asking more often than this shows nothing new. */
export const CLIENT_SPEED_REFRESH_MS = 1_000;

// Fixed width and tabular digits: the value changes every second and must not move the row.
const badgeClass = "min-w-[7.5rem] justify-center gap-1 text-xs tabular-nums";

interface Props {
    clientId?: string;
    url?: string;
}

const ClientSpeedWidget: FC<Props> = ({ clientId, url }) => {
    const { t } = useTranslation();
    const speedUrl = url ?? `clients-speed/${clientId ?? ""}`;
    const { data, isLoading } = useApiQuery<ApiResponse<ClientSpeed>>({
        queryKey: ["client-speed", speedUrl],
        url: speedUrl,
        pagination: false,
        enabled: Boolean(url) || Boolean(clientId),
        // A hidden tab stops asking; React Query also never starts a new read while one is still out.
        refetchInterval: () => (typeof document !== "undefined" && document.hidden ? false : CLIENT_SPEED_REFRESH_MS),
        refetchIntervalInBackground: false,
        retry: 0,
    });

    const speed = data?.data;

    // The same badges while loading, so the row keeps its height when the first reading arrives.
    if (isLoading) {
        return (
            <div className="flex gap-2" aria-busy="true">
                <Badge variant="secondary" className={cn(badgeClass, "animate-pulse")} aria-hidden>&nbsp;</Badge>
                <Badge variant="secondary" className={cn(badgeClass, "animate-pulse")} aria-hidden>&nbsp;</Badge>
            </div>
        );
    }

    return (
        <div className="flex gap-2">
            <Badge variant="secondary" className={badgeClass} aria-label={t("client.speed.upload")}>
                <Upload className="h-3 w-3" aria-hidden />
                {speed?.upload_speed ?? "—"}
            </Badge>
            <Badge variant="secondary" className={badgeClass} aria-label={t("client.speed.download")}>
                <Download className="h-3 w-3" aria-hidden />
                {speed?.download_speed ?? "—"}
            </Badge>
        </div>
    );
};

export default ClientSpeedWidget;
