"use client";

import { FC } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, Receipt, type LucideIcon } from "lucide-react";
import StatChips, { type StatChipsDensity } from "@/components/stat-chips";
import { Skeleton } from "@/components/ui/skeleton";
import { toNumber } from "@/lib/helper/helper";
import {
  FundTransactionTypeValues,
  type FundTransactionType,
  type FundTransactionTypeTotals,
} from "@/components/fund-transactions/fund-transaction-type";

type Props = {
  totals?: FundTransactionTypeTotals | null;
  isLoading?: boolean;
  /** Table toolbar: sized by the toolbar fit (see `useStatChipsToolbar`). */
  density?: StatChipsDensity;
};

const TYPE_ICONS: Record<FundTransactionType, LucideIcon> = {
  deposit: ArrowDownLeft,
  transfer: ArrowLeftRight,
  withdraw: ArrowUpRight,
  expense: Receipt,
  salary: Banknote,
};

/** Types with a total above zero, in the filter's order. */
export function positiveTypeTotals(totals?: FundTransactionTypeTotals | null) {
  return FundTransactionTypeValues
    .map((type) => ({ type, amount: toNumber(totals?.[type]) }))
    .filter(({ amount }) => amount > 0);
}

/**
 * One chip per transaction type (see `StatChips`), for the table toolbar's center.
 * A type shows only when its total is above zero.
 */
const FundTransactionReports: FC<Props> = ({ totals, isLoading = false, density = "grid" }) => {
  if (isLoading) {
    return <Skeleton className="h-9 w-40 rounded-[var(--radius)]" />;
  }

  const items = positiveTypeTotals(totals);
  if (items.length === 0) return null;

  return (
    <StatChips
      items={items.map(({ type, amount }) => ({
        key: type,
        label: `fund_transaction.transaction_type.options.${type}`,
        icon: TYPE_ICONS[type],
        amount,
      }))}
      layout="toolbar"
      density={density}
    />
  );
};

export default FundTransactionReports;
