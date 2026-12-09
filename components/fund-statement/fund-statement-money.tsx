"use client";

import { FC } from "react";
import DisplayCount from "@/components/display-count";
import { cn } from "@/lib/utils";

/** A money amount in the statement: currency, digits that line up, no count-up animation. */
const Money: FC<{ amount: number; className?: string }> = ({ amount, className }) => (
  <DisplayCount amount={amount} formatCurrency animate={false} className={cn("whitespace-nowrap tabular-nums", className)} />
);

export default Money;
