"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

/**
 * Still "up", but the last check(s) failed: the device is marked down only after `fail_threshold` failures in a
 * row, so a red last bar next to an "Up" badge is expected for a while. Null when nothing failed.
 */
export function notAnswering(
    state: string | null | undefined,
    failures: number | null | undefined,
    threshold: number | null | undefined
): { count: number; threshold: number } | null {
    const count = Number(failures ?? 0);
    if (state !== "up" || !Number.isFinite(count) || count <= 0) return null;
    const limit = Number(threshold ?? 0);
    return { count, threshold: Number.isFinite(limit) && limit > 0 ? limit : count + 1 };
}

/**
 * Why a device whose ping fails is not down: "snmp" = still up, the OLT answers its polls (ICMP blocked or
 * lost); "traffic" = unreachable from the server, but customers behind it are online. Null otherwise.
 */
export function monitorReason(
    state: string | null | undefined,
    via: string | null | undefined,
    failures: number | null | undefined
): "snmp" | "traffic" | null {
    if (state === "unreachable") return "traffic";
    return state === "up" && via === "snmp" && Number(failures ?? 0) > 0 ? "snmp" : null;
}

interface Props {
    state: string | null | undefined;
    failures: number | null | undefined;
    threshold: number | null | undefined;
    /** monitor_via: the evidence that decided the state (ping, snmp, traffic). */
    via?: string | null;
    className?: string;
}

/**
 * Amber "Not answering — 1 of 2 failed checks; marked Down if it continues", or, once other evidence decided,
 * why the device is not down (monitorReason).
 */
export default function NotAnsweringBadge({ state, failures, threshold, via, className }: Props) {
    const { t } = useTranslation();
    const reason = monitorReason(state, via, failures);
    const info = reason ? null : notAnswering(state, failures, threshold);
    if (!reason && !info) return null;

    return (
        <span
            role="status"
            className={cn(
                "theme-badge-warning inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium",
                className
            )}
        >
            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
            {reason
                ? t(`monitoring.reason.${reason}`)
                : t("monitoring.not_answering", { count: info?.count, threshold: info?.threshold })}
        </span>
    );
}
