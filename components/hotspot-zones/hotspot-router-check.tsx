"use client";

import { FC } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { keepPreviousData } from "@tanstack/react-query";
import { AlertCircle, AlertTriangle, CircleCheck, type LucideIcon } from "lucide-react";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { Skeleton } from "@/components/ui/skeleton";
import { themeToneClass } from "@/components/my-badge";
import { cn } from "@/lib/utils";
import {
    ADDRESS_RANGE_PATTERN,
    type RouterCheck,
    type RouterCheckFinding,
} from "@/components/hotspot-zones/hotspot-zone-type";

type Props = {
    /** The zone being edited: its own interface and range do not count as taken. */
    zoneId?: string;
};

const LEVELS: Record<RouterCheckFinding["level"], { icon: LucideIcon; tone: string }> = {
    ok: { icon: CircleCheck, tone: themeToneClass.success },
    warning: { icon: AlertTriangle, tone: themeToneClass.warning },
    error: { icon: AlertCircle, tone: themeToneClass.danger },
};

/** A check has at most this many lines; the box keeps room for all of them. */
const MAX_LINES = 5;

/**
 * Whether the chosen router is ready for the zone: read again whenever the router, the
 * interface or a complete address range changes. A field of the zone form (it reads the
 * form's values); it holds no value of its own.
 */
const HotspotRouterCheck: FC<Props> = ({ zoneId }) => {
    const { t, i18n } = useTranslation();
    const [networkId, routerInterface, addressRange] = useWatch({ name: ["network_id", "interface", "address_range"] });
    const range = typeof addressRange === "string" && ADDRESS_RANGE_PATTERN.test(addressRange.trim()) ? addressRange.trim() : undefined;
    const hasRouter = Boolean(networkId);

    const { data, isLoading, isFetching, isError } = useApiQuery<ApiResponse<RouterCheck>>({
        queryKey: ["hotspot-zones", "router-check"],
        url: "hotspot-zones/router-check",
        params: {
            network_id: networkId,
            ...(routerInterface ? { interface: routerInterface } : {}),
            ...(range ? { address_range: range } : {}),
            ...(zoneId ? { zone: zoneId } : {}),
        },
        pagination: false,
        enabled: hasRouter,
        // The last answer stays (dimmed) while the next one loads, so the lines do not blink.
        placeholderData: keepPreviousData,
    });

    const check = hasRouter ? data?.data : undefined;

    /** The line in the reader's language when there is one for its key, else the API's English text. */
    const lineText = (finding: RouterCheckFinding): string => {
        const key = finding.key === "reachable" && finding.level === "error"
            ? "hotspot.zone.check.unreachable"
            : finding.key === "reachable" && !finding.params?.version
                ? "hotspot.zone.check.reachable_no_version"
                : `hotspot.zone.check.${finding.key}`;

        return i18n.exists(key) ? t(key, finding.params ?? {}) : finding.message;
    };

    return (
        <section aria-live="polite" className="rounded-[var(--radius)] border border-border bg-muted/40 p-3">
            <h3 className="text-sm font-medium">{t("hotspot.zone.check.title")}</h3>
            {/* Fixed room for every line, so the form below does not move while the check runs. */}
            <ul className={cn("mt-2 flex min-h-[8.5rem] flex-col gap-2 text-sm transition-opacity", isFetching && check && "opacity-60")}>
                {!hasRouter && <li className="text-muted-foreground">{t("hotspot.zone.check.choose_router")}</li>}
                {hasRouter && isLoading && Array.from({ length: MAX_LINES - 2 }, (_, index) => (
                    <li key={index}><Skeleton className="h-5 w-2/3" /></li>
                ))}
                {hasRouter && isError && !check && (
                    <li className={cn("flex items-start gap-2", themeToneClass.danger)}>
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t("hotspot.zone.check.failed")}</span>
                    </li>
                )}
                {check?.checks.slice(0, MAX_LINES).map((finding) => {
                    const { icon: Icon, tone } = LEVELS[finding.level] ?? LEVELS.ok;
                    return (
                        <li key={finding.key} className="flex items-start gap-2">
                            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", tone)} aria-hidden="true" />
                            <span>{lineText(finding)}</span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

export default HotspotRouterCheck;
