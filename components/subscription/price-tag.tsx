"use client";

import { useTranslation } from "react-i18next";
import type { SubscriptionPrice } from "@/components/subscription/subscription-discount-type";
import { cn } from "@/lib/utils";

type Props = {
  price?: SubscriptionPrice | null;
  size?: "md" | "lg";
  className?: string;
};

/**
 * What a plan costs a period: "৳1,350 / month", the price before a discount struck through
 * next to it, and the discount and tax underneath. Subscription screens only.
 */
export default function PriceTag({ price, size = "md", className }: Props) {
  const { t } = useTranslation();

  if (!price) {
    return <span className={cn("text-sm text-muted-foreground", className)}>{t("subscription.price_tag.not_sold")}</span>;
  }

  // The plan price before the discount (tax, 0 for now, is shown on its own line).
  const before = price.full;
  const discounted = price.discount > 0;

  return (
    <span className={cn("flex flex-col gap-0.5", className)}>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className={cn("font-semibold tabular-nums", size === "lg" ? "text-2xl" : "text-lg")}>
          ৳{price.total.toLocaleString()}
        </span>
        <span className="text-sm text-muted-foreground">/ {t(`subscription.period.${price.period}`)}</span>
        {discounted ? (
          <span className="text-sm tabular-nums text-muted-foreground line-through">৳{before.toLocaleString()}</span>
        ) : null}
      </span>
      {discounted || price.tax > 0 ? (
        <span className="text-xs text-muted-foreground">
          {[
            discounted
              ? t("subscription.price_tag.discount", { amount: price.discount.toLocaleString() })
              : null,
            price.tax > 0 ? t("subscription.price_tag.tax", { amount: price.tax.toLocaleString(), percent: price.tax_percent }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      ) : null}
    </span>
  );
}
