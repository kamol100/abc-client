"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { LEVEL_STROKE, LEVEL_TEXT, gaugeFraction } from "./olt-health-format";
import type { HealthLevel } from "./olt-health-type";

// A 240° arc open at the bottom (like a speedometer). pathLength=100 lets the value arc be a dash of `percent`.
const CX = 100;
const CY = 100;
const R = 80;
const START = 150;
const SWEEP = 240;

function point(angle: number) {
    const rad = (angle * Math.PI) / 180;
    return `${(CX + R * Math.cos(rad)).toFixed(2)} ${(CY + R * Math.sin(rad)).toFixed(2)}`;
}

const ARC = `M ${point(START)} A ${R} ${R} 0 1 1 ${point(START + SWEEP)}`;

interface Props {
    icon: LucideIcon;
    label: string;
    /** "9%", "29°C"; "—" when not reported */
    valueText: string;
    value: number | null;
    max: number;
    caption: string | null;
    level: HealthLevel | null;
}

/** One health gauge: icon + label, the value, a caption (model, sensor) and the level word. Fixed height. */
export default function HealthGauge({ icon: Icon, label, valueText, value, max, caption, level }: Props) {
    const { t } = useTranslation();
    const tone = level ?? "none";
    const percent = gaugeFraction(value, max) * 100;
    const levelText = level ? t(`olt.health.level.${level}`) : t("olt.health.not_reported");

    return (
        <figure className="relative mx-auto aspect-[200/170] w-full max-w-[220px]" aria-label={`${label}: ${valueText}, ${levelText}`}>
            <svg viewBox="0 0 200 170" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <path d={ARC} pathLength={100} fill="none" strokeWidth={12} strokeLinecap="round" className={cn(LEVEL_STROKE[tone], "opacity-15")} />
                {value != null && (
                    <path
                        d={ARC}
                        pathLength={100}
                        fill="none"
                        strokeWidth={12}
                        strokeLinecap="round"
                        strokeDasharray={`${percent} 100`}
                        className={cn(LEVEL_STROKE[tone], "transition-[stroke-dasharray] duration-500")}
                    />
                )}
            </svg>
            <figcaption className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 pt-2 text-center">
                <span className={cn("inline-flex items-center gap-1 text-sm font-medium", LEVEL_TEXT[tone])}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {label}
                </span>
                <span className="text-3xl font-semibold tabular-nums tracking-tight">{valueText}</span>
                <span className="h-4 max-w-[9rem] truncate text-xs text-muted-foreground" title={caption ?? undefined}>
                    {caption}
                </span>
                <span className={cn("mt-5 text-sm font-medium", LEVEL_TEXT[tone])}>{levelText}</span>
            </figcaption>
        </figure>
    );
}
