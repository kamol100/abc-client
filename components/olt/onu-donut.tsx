import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DonutSegment {
    key: string;
    value: number;
    /** Stroke colour class, e.g. "stroke-green-600". */
    ring: string;
}

interface Props {
    segments: DonutSegment[];
    /** Accessible description of the whole ring. */
    label: string;
    /** What a full ring stands for. Default: the sum of the segments; a larger total leaves grey track. */
    total?: number;
    /** Size classes of the square box, e.g. "size-28". */
    className?: string;
    /** Shown in the middle of the ring. */
    children?: ReactNode;
}

/**
 * A ring split into segments by value (dashes of a pathLength=100 circle laid one after another).
 * An empty total shows only the grey track.
 */
export default function OnuDonut({ segments, label, total: fullRing, className, children }: Props) {
    const sum = segments.reduce((acc, segment) => acc + Math.max(0, segment.value), 0);
    const total = Math.max(fullRing ?? sum, sum);
    let offset = 0;
    const parts = segments
        .map((segment) => {
            const share = total > 0 ? (Math.max(0, segment.value) / total) * 100 : 0;
            const part = { ...segment, share, offset };
            offset += share;
            return part;
        })
        .filter((part) => part.share > 0);

    return (
        <div className={cn("relative shrink-0", className)}>
            <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" role="img" aria-label={label}>
                <circle cx="21" cy="21" r="15.9155" fill="none" strokeWidth="4.5" className="stroke-muted" />
                {parts.map((part) => (
                    <circle
                        key={part.key}
                        cx="21"
                        cy="21"
                        r="15.9155"
                        fill="none"
                        strokeWidth="4.5"
                        pathLength={100}
                        strokeDasharray={`${part.share} ${100 - part.share}`}
                        strokeDashoffset={-part.offset}
                        className={part.ring}
                    />
                ))}
            </svg>
            {children && <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>}
        </div>
    );
}
