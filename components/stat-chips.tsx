"use client";

import { FC, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import DisplayCount, { type DisplayCountFormatter } from "@/components/display-count";
import { useToolbarFit } from "@/components/data-table/toolbar/use-toolbar-fit";

/**
 * "full": one row. "compact": one row without the icons. "tight": the same with
 * less padding. "plain": the same, and amounts lose the "/-" and a ".00" (tablets).
 * "grid": two columns (phones, or when even "plain" does not fit).
 */
export type StatChipsDensity = "full" | "compact" | "tight" | "plain" | "grid";

export type StatChip = {
    key: string;
    /** Translation key. */
    label: string;
    icon: LucideIcon;
    /** Text color token for the icon and amount, e.g. "text-destructive". */
    tone?: string;
    amount: number;
    /** "money" (default): BDT amount. "count": a plain number, e.g. a quantity. */
    format?: "money" | "count";
    /** This chip alone is still loading (its amount comes from another query). */
    loading?: boolean;
};

type Props = {
    items: StatChip[];
    isLoading?: boolean;
    /**
     * "block" (default): its own row above a table, chips in one wrapping row.
     * "toolbar": in the table toolbar's center, sized by `density`.
     */
    layout?: "block" | "toolbar";
    /** Toolbar layout only; `useStatChipsToolbar` picks it from the room the toolbar has. */
    density?: StatChipsDensity;
    /** Extra classes on the list, e.g. "ml-auto" to push it right in a header row. */
    className?: string;
};

/**
 * "plain" amounts. The fraction is decided by the chip's final amount, not by the
 * value on screen, so the count-up animation keeps one width. Paisa that are not
 * zero stay: 1,250.50 is not shown as 1,251.
 */
const plainAmount = (fractionDigits: number): DisplayCountFormatter => (value, { locale }) =>
    new Intl.NumberFormat(locale, {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    }).format(value);
const PLAIN_WHOLE = plainAmount(0);
const PLAIN_FRACTION = plainAmount(2);

/**
 * Money totals as chips, the same style as the navbar wallet balance.
 * Desktop: one row of h-9 chips. Phones: a two-column grid, label above the amount;
 * with an odd number of chips the last one takes the full row.
 * The amount slot keeps its size while loading, so the list below does not move.
 */
const StatChips: FC<Props> = ({ items, isLoading = false, layout = "block", density = "grid", className }) => {
    const { t } = useTranslation();
    const oddCount = items.length % 2 === 1;
    // One row in the toolbar: never wraps; the table steps the density down instead.
    const row = layout === "toolbar" && density !== "grid";
    const noIcons = row && density !== "full";
    const tight = row && (density === "tight" || density === "plain");
    const plain = row && density === "plain";

    return (
        <dl
            className={cn(
                row ? cn("flex items-center", tight ? "gap-1" : noIcons ? "gap-1.5" : "gap-2") : "grid grid-cols-2 gap-2",
                layout === "block" && "sm:flex sm:flex-wrap sm:items-center",
                layout === "toolbar" && !row && "w-full",
                className,
            )}
        >
            {items.map(({ key, label, icon: Icon, tone, amount, format = "money", loading }) => (
                <div
                    key={key}
                    className={cn(
                        "flex min-w-0 flex-col gap-0.5 rounded-[var(--radius)] border border-border bg-background py-1.5 sm:h-9 sm:flex-row sm:items-center sm:whitespace-nowrap sm:py-0",
                        tight ? "px-1.5 sm:gap-1" : noIcons ? "px-2 sm:gap-1.5" : "px-2.5 sm:gap-2",
                        !row && oddCount && "last:col-span-2",
                    )}
                >
                    <dt className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                        {!noIcons && <Icon className={cn("size-4 shrink-0", tone)} aria-hidden />}
                        <span className="truncate">{t(label)}</span>
                    </dt>
                    <dd className={cn("flex h-5 items-center text-sm font-semibold sm:justify-end", !noIcons && "min-w-16", tone)}>
                        {isLoading || loading ? (
                            <Skeleton className="h-4 w-16" />
                        ) : format === "count" ? (
                            <DisplayCount amount={amount} className="tabular-nums" animate duration={800} />
                        ) : (
                            <DisplayCount
                                amount={amount}
                                formatCurrency
                                currency="BDT"
                                currencySuffix={!plain}
                                formatter={plain ? (Number.isInteger(amount) ? PLAIN_WHOLE : PLAIN_FRACTION) : undefined}
                                animate
                                duration={800}
                            />
                        )}
                    </dd>
                </div>
            ))}
        </dl>
    );
};

export default StatChips;

// Toolbar fit level 0 and 1 show the chips in full; each level after that is one step narrower.
const TOOLBAR_DENSITIES: StatChipsDensity[] = ["full", "compact", "tight", "plain"];

type ToolbarOptions = {
    /** Title text (already translated), e.g. "Invoices". */
    title: string;
    /** Row count; shown next to the title, and alone as a chip when room runs out. */
    total?: number;
    isMobile: boolean;
    /** Anything that changes the toolbar's width: loading, totals, count. */
    fitKey: unknown;
};

/**
 * Keeps a table toolbar with chips in its center on one row. When it does not fit,
 * it gives up room in this order: the title becomes a count chip, the chips lose
 * their icons, then their padding, then the ".00/-" of whole amounts. Only when that
 * is still too wide do the chips fall back to the two-column grid. Phones use the grid.
 *
 * Returns the toolbar `title` node and the `density` to pass to `StatChips`.
 */
export function useStatChipsToolbar({ title, total, isMobile, fitKey }: ToolbarOptions): {
    title: ReactNode;
    density: StatChipsDensity;
} {
    const { level, anchorRef } = useToolbarFit(TOOLBAR_DENSITIES.length + 1, `${fitKey}|${title}|${total}`);
    const density: StatChipsDensity = isMobile ? "grid" : TOOLBAR_DENSITIES[Math.max(0, level - 1)] ?? "grid";
    const countOnly = level >= 1 && Boolean(total);
    const titleText = total ? `${title} (${total})` : title;

    return {
        density,
        title: (
            <span ref={anchorRef} className="flex min-h-9 items-center whitespace-nowrap">
                {countOnly ? (
                    // Count chip: the label gives its room to the chips. It stays for screen readers and on hover.
                    <span
                        title={titleText}
                        className="flex h-9 min-w-9 items-center justify-center rounded-[var(--radius)] border border-border bg-background px-2.5 text-sm font-semibold tabular-nums"
                    >
                        <span className="sr-only">{title} </span>
                        {total}
                    </span>
                ) : (
                    titleText
                )}
            </span>
        ),
    };
}
