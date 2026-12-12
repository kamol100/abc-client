"use client";

import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import { cn } from "@/lib/utils";
import { niceAxisMax, ponTypes, portTone, portUsePct, shortPortName } from "./olt-health-format";
import type { OltHealth } from "./olt-health-type";

const TONE_TEXT = {
    full: "text-red-600 dark:text-red-500 font-semibold",
    busy: "text-amber-600 dark:text-amber-500 font-semibold",
    ok: "text-green-600 dark:text-green-500",
    empty: "text-muted-foreground",
} as const;

/**
 * One column per PON port: the capacity as the track, registered ONUs as the bar, online ONUs as its solid part.
 * Bars, not a line: ports are separate interfaces, nothing flows from one to the next. Scrolls sideways on phones.
 */
export default function PonCapacityCard({ pon, onus, model }: { pon: OltHealth["pon"]; onus: OltHealth["onus"]; model: string | null }) {
    const { t } = useTranslation();
    const ports = pon.ports;
    const axisMax = niceAxisMax(Math.max(0, ...ports.map((port) => Math.max(port.capacity, port.onu_total))), 8);
    const types = ponTypes(ports);
    const capacities = [...new Set(ports.map((port) => port.capacity))];
    const perPort = capacities.length === 1 ? capacities[0] : null;
    const badge = [model, types].filter(Boolean).join(" · ");
    const height = (value: number) => `${Math.min(100, (value / axisMax) * 100)}%`;

    const capacityNote =
        pon.capacity_override != null
            ? t("olt.health.pon.capacity_override", { count: pon.capacity_override })
            : t("olt.health.pon.capacity_default", {
                  gpon: pon.capacity_defaults.GPON ?? 128,
                  epon: pon.capacity_defaults.EPON ?? 64,
              });

    return (
        <Card className="flex flex-col gap-5 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="text-base font-semibold">{t("olt.health.pon.title")}</h2>
                    <p className="text-sm text-muted-foreground">{t("olt.health.pon.subtitle", { count: ports.length })}</p>
                </div>
                {badge && <span className="rounded-md border bg-muted/40 px-3 py-1.5 text-sm font-medium">{badge}</span>}
            </div>

            {ports.length === 0 ? (
                <p className="grid h-56 place-items-center rounded-md border border-dashed text-sm text-muted-foreground">
                    {t("olt.health.pon.empty")}
                </p>
            ) : (
                <div className="flex gap-2">
                    <div className="flex h-56 w-8 shrink-0 flex-col justify-between pb-0 text-right text-[11px] tabular-nums text-muted-foreground">
                        <span>{axisMax}</span>
                        <span>{axisMax / 2}</span>
                        <span>0</span>
                    </div>
                    <div className="min-w-0 flex-1 overflow-x-auto pb-1">
                        <div className="flex min-w-max gap-1.5 sm:min-w-0">
                            {ports.map((port) => {
                                const tone = portTone(port);
                                const title = t("olt.health.pon.bar_title", {
                                    name: port.name,
                                    registered: port.onu_total,
                                    online: port.onu_online,
                                    capacity: port.capacity,
                                    pct: portUsePct(port),
                                });
                                return (
                                    <div key={port.id} className="flex w-8 min-w-8 flex-1 flex-col items-center gap-1 sm:min-w-0" title={title}>
                                        <div className="relative h-56 w-full max-w-8 border-b border-border" aria-label={title} role="img">
                                            <div className="absolute inset-x-0 bottom-0 rounded-t-sm bg-muted" style={{ height: height(port.capacity) }} />
                                            <div className="absolute inset-x-0 bottom-0 rounded-t-sm bg-green-600/35" style={{ height: height(port.onu_total) }} />
                                            <div className="absolute inset-x-0 bottom-0 rounded-t-sm bg-green-600" style={{ height: height(port.onu_online) }} />
                                            {port.oper_state === "down" && <span className="absolute inset-x-0 top-0 h-1 rounded-sm bg-red-600" />}
                                        </div>
                                        <span className="w-full truncate text-center text-[11px] text-muted-foreground">{shortPortName(port.name)}</span>
                                        <span className={cn("text-[11px] tabular-nums", TONE_TEXT[tone])}>{portUsePct(port)}%</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-muted ring-1 ring-border" />{t("olt.health.pon.legend_capacity")}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-green-600/35" />{t("olt.health.pon.legend_registered")}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-green-600" />{t("olt.health.pon.legend_online")}</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-1 w-2.5 rounded-sm bg-red-600" />{t("olt.health.pon.legend_down")}</span>
                <span className="sm:ml-auto">{capacityNote}</span>
            </div>

            <dl className="grid grid-cols-2 gap-4 rounded-lg border bg-muted/30 p-4 lg:grid-cols-4">
                <Stat label={perPort != null ? t("olt.health.pon.max_capacity_per", { count: perPort }) : t("olt.health.pon.max_capacity")} value={t("olt.health.pon.cap_value", { count: pon.totals.capacity })} />
                <Stat label={t("olt.health.pon.registered")} value={t("olt.health.pon.registered_value", { count: pon.totals.registered })} tone="text-green-600 dark:text-green-500" />
                <Stat label={t("olt.health.pon.active")} value={t("olt.health.onus.count", { count: onus.online })} tone="text-green-600 dark:text-green-500" />
                <Stat
                    label={t("olt.health.pon.issues")}
                    value={t("olt.health.pon.issues_value", { count: onus.issues })}
                    tone={onus.issues > 0 ? "text-amber-600 dark:text-amber-500" : "text-muted-foreground"}
                />
            </dl>
        </Card>
    );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <dt className="truncate text-xs text-muted-foreground">{label}</dt>
            <dd className={cn("truncate text-base font-semibold tabular-nums", tone)}>{value}</dd>
        </div>
    );
}
