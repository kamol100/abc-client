"use client";

import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import OnuDonut from "@/components/olt/onu-donut";
import { cn } from "@/lib/utils";
import type { OltHealth } from "./olt-health-type";

type Onus = OltHealth["onus"];

const ROWS: { key: keyof Pick<Onus, "online" | "power_off" | "wire_down" | "offline">; bar: string; text: string; ring: string }[] = [
    { key: "online", bar: "bg-green-600", text: "text-green-600 dark:text-green-500", ring: "stroke-green-600" },
    { key: "power_off", bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-500", ring: "stroke-amber-500" },
    { key: "wire_down", bar: "bg-red-600", text: "text-red-600 dark:text-red-500", ring: "stroke-red-600" },
    { key: "offline", bar: "bg-zinc-400 dark:bg-zinc-500", text: "text-muted-foreground", ring: "stroke-zinc-400 dark:stroke-zinc-500" },
];

/** Donut of online / power off (dying gasp) / wire down (LOS) / offline, and one bar row per status. */
export default function OnuStatusCard({ onus, asOf, className }: { onus: Onus; asOf: string | null; className?: string }) {
    const { t } = useTranslation();
    const onlinePct = onus.total > 0 ? Math.round((onus.online / onus.total) * 100) : 0;

    return (
        <Card className={cn("flex flex-col gap-5 p-4 sm:p-5", className)}>
            <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="text-base font-semibold">{t("olt.health.onus.title")}</h2>
                    <p className="flex items-baseline gap-1.5">
                        <span className="text-4xl font-semibold tabular-nums">{onus.online}</span>
                        <span className="text-sm text-muted-foreground">{t("olt.health.onus.unit")}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">{t("olt.health.onus.of_total", { total: onus.total })}</p>
                    <p className="h-4 truncate text-xs text-muted-foreground">{asOf}</p>
                </div>
                <OnuDonut
                    className="h-28 w-28"
                    total={onus.total}
                    label={t("olt.health.onus.donut_aria", { pct: onlinePct })}
                    segments={ROWS.map((row) => ({ key: row.key, value: onus[row.key], ring: row.ring }))}
                >
                    <span className="text-xl font-semibold tabular-nums">{onlinePct}%</span>
                    <span className="text-[11px] text-muted-foreground">{t("olt.health.onus.online_word")}</span>
                </OnuDonut>
            </div>

            <ul className="mt-auto flex flex-col gap-4">
                {ROWS.map((row) => {
                    const count = onus[row.key];
                    const pct = onus.total > 0 ? (count / onus.total) * 100 : 0;
                    return (
                        <li key={row.key} className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between gap-3 text-sm">
                                <span className="font-medium">{t(`olt.health.onus.${row.key}`)}</span>
                                <span className={cn("font-medium tabular-nums", count > 0 ? row.text : "text-muted-foreground")}>
                                    {t("olt.health.onus.count", { count })}
                                </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-muted" title={t(`olt.health.onus.${row.key}_hint`)}>
                                <div className={cn("h-full origin-left rounded-full transition-transform duration-500", row.bar)} style={{ transform: `scaleX(${pct / 100})` }} />
                            </div>
                        </li>
                    );
                })}
            </ul>
        </Card>
    );
}
