"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { CircleAlert } from "lucide-react";
import Money from "@/components/fund-statement/fund-statement-money";
import { fundTone, type BkashSplit } from "@/components/fund-statement/fund-statement-model";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

/* The fund palette (globals.css --fund-1…6): one colour per fund, light and dark. */
const FUND_BG = [
  "bg-[hsl(var(--fund-1))]",
  "bg-[hsl(var(--fund-2))]",
  "bg-[hsl(var(--fund-3))]",
  "bg-[hsl(var(--fund-4))]",
  "bg-[hsl(var(--fund-5))]",
  "bg-[hsl(var(--fund-6))]",
];

export const fundBg = (tone: number): string => FUND_BG[fundTone(tone)];

/** A colour swatch; striped for money staff still hold. */
export const Swatch: FC<{ tone: number; striped?: boolean; className?: string }> = ({ tone, striped, className }) => (
  <span className={cn("size-2.5 shrink-0 rounded-sm", fundBg(tone), striped && "fund-stripes", className)} aria-hidden="true" />
);

/** A swatch centred on the first line of the text beside it: the box is one line tall. */
const LineSwatch: FC<{ tone: number; striped?: boolean }> = ({ tone, striped }) => (
  <span className="flex h-[1lh] shrink-0 items-center" aria-hidden="true">
    <Swatch tone={tone} striped={striped} />
  </span>
);

/** Percent of `base`, for a bar width. */
const percent = (amount: number, base: number): number => (base > 0 ? Math.max(0, (amount / base) * 100) : 0);

/** One bar for the bKash fund: the online part solid, each collector's share striped. */
export const BkashSplitBar: FC<{ split: BkashSplit; closing: number; tone: number }> = ({ split, closing, tone }) => {
  // When the shares exceed the balance the bar is drawn on the shares, so it never overflows.
  const base = Math.max(closing, split.staff_total);
  const staff = split.staff.filter((collector) => collector.share > 0);

  return (
    <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
      {split.online > 0 && (
        // Widths are shares of the balance: data, so they cannot be Tailwind classes.
        <div className={fundBg(tone)} style={{ width: `${percent(split.online, base)}%` }} />
      )}
      {staff.map((collector) => (
        <div
          key={collector.id}
          className={cn(fundBg(tone), "fund-stripes")}
          style={{ width: `${percent(collector.share, base)}%` }}
        />
      ))}
    </div>
  );
};

/** Who holds the bKash money: online / company's own, then each collector. */
export const BkashHolders: FC<{ split: BkashSplit; tone: number; showCollected?: boolean; className?: string }> = ({
  split,
  tone,
  showCollected = false,
  className,
}) => {
  const { t } = useTranslation();
  // The period's collection goes on its own line, so a long name never hides it.
  const collectedNote = (amount: number) =>
    showCollected && amount > 0 ? (
      <span className="block text-xs text-muted-foreground">
        {t("fund_statement.bkash.collected_in_period", { amount: formatMoney(amount, 2) })}
      </span>
    ) : null;

  return (
    <ul className={cn("space-y-1.5 text-[13px]", className)}>
      <li className="flex justify-between gap-3">
        <span className="flex min-w-0 items-start gap-1.5">
          <LineSwatch tone={tone} />
          <span className="min-w-0 break-words">
            {t("fund_statement.bkash.online")}
            {collectedNote(split.online_collected)}
          </span>
        </span>
        <Money amount={Math.max(0, split.online)} className="font-medium" />
      </li>
      {split.staff
        .filter((collector) => collector.share > 0 || (showCollected && collector.collected > 0))
        .map((collector) => (
          <li key={collector.id} className="flex justify-between gap-3">
            <span className="flex min-w-0 items-start gap-1.5">
              <LineSwatch tone={tone} striped />
              <span className="min-w-0 break-words">
                {collector.name}
                <span className="text-muted-foreground"> · {t("fund_statement.bkash.to_hand_over")}</span>
                {collectedNote(collector.collected)}
              </span>
            </span>
            <Money amount={collector.share} className="font-medium" />
          </li>
        ))}
      {!split.balanced && (
        <li role="alert" className="theme-tone-danger flex items-start gap-1.5 pt-1 text-xs">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
          {t("fund_statement.bkash.unbalanced", { amount: formatMoney(Math.abs(split.online), 2) })}
        </li>
      )}
    </ul>
  );
};
