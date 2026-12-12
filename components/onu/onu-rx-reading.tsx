"use client";

import { useTranslation } from "react-i18next";
import { formatDateTime, formatDbm, useMonitoringFormat } from "@/components/monitoring/monitoring-format";
import { cn } from "@/lib/utils";
import { onuIsDown, rxClass } from "./onu-power";
import type { OnuStatus } from "./onu-type";

interface Props {
    rx: number | null | undefined;
    status: OnuStatus | string | null | undefined;
    /** Low-power threshold in dBm (company setting). */
    threshold: number;
    /** false: the whole OLT's data is from an old poll; the reading is muted like the status. */
    statusKnown?: boolean;
    /** When the low-power state started (`rx_low_since`). */
    lowSince?: string | null;
    /** When the ONU was last online: the time of a down ONU's last reading. */
    lastOnlineAt?: string | null;
    className?: string;
}

/**
 * The ONU's RX power. A down ONU reports none, so its value is the last one from before it went down: shown
 * grey with "Before it went down", and a low state from then is not counted on ("Was low", no running timer).
 */
export default function OnuRxReading({ rx, status, threshold, statusKnown, lowSince, lastOnlineAt, className }: Props) {
    const { t } = useTranslation();
    const { duration, secondsSince } = useMonitoringFormat();
    const down = onuIsDown(status);
    const muted = statusKnown === false || down;

    return (
        <span className={cn("flex flex-col", className)}>
            <span className={cn("tabular-nums", muted ? "text-muted-foreground" : rxClass(rx, threshold))}>{formatDbm(rx)}</span>
            {down && rx != null && (
                <span className="text-xs text-muted-foreground" title={lastOnlineAt ? formatDateTime(lastOnlineAt) : undefined}>
                    {t("onu.rx_before_down")}
                </span>
            )}
            {lowSince && (
                <span className="text-xs text-muted-foreground" title={formatDateTime(lowSince)}>
                    {down ? t("onu.was_low") : t("onu.low_for", { duration: duration(secondsSince(lowSince)) })}
                </span>
            )}
        </span>
    );
}
