"use client";

import { FC } from "react";
import {
  Ban,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock,
  TimerOff,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import StatChips, { type StatChipsDensity } from "@/components/stat-chips";
import { Skeleton } from "@/components/ui/skeleton";
import type { BkashPaymentReports, BkashPaymentStatus } from "@/components/bkash-payments/bkash-payment-type";

type Props = {
  reports?: BkashPaymentReports | null;
  isLoading?: boolean;
  /** Table toolbar: sized by the toolbar fit (see `useStatChipsToolbar`). */
  density?: StatChipsDensity;
};

/** Chip order: money in the books first, then what needs a look, then what never paid. */
const STATUS_CHIPS: { status: BkashPaymentStatus; icon: LucideIcon; tone?: string }[] = [
  { status: "recorded", icon: CircleCheck, tone: "theme-tone-success" },
  { status: "completed", icon: Clock, tone: "theme-tone-warning" },
  { status: "needs_review", icon: TriangleAlert, tone: "theme-tone-danger" },
  { status: "created", icon: CircleDashed },
  { status: "failed", icon: CircleX, tone: "theme-tone-danger" },
  { status: "cancelled", icon: Ban },
  { status: "expired", icon: TimerOff },
];

/** Statuses with an amount above zero, in chip order. */
export function bkashStatusChips(reports?: BkashPaymentReports | null) {
  return STATUS_CHIPS.filter(({ status }) => (reports?.[status] ?? 0) > 0);
}

/**
 * Amount per payment status (see `StatChips`), for the table toolbar's center.
 * A status shows only when it has an amount, as on the fund transaction list.
 */
const BkashPaymentReportsChips: FC<Props> = ({ reports, isLoading = false, density = "grid" }) => {
  if (isLoading) {
    return <Skeleton className="h-9 w-40 rounded-[var(--radius)]" />;
  }

  const chips = bkashStatusChips(reports);
  if (chips.length === 0) return null;

  return (
    <StatChips
      items={chips.map(({ status, icon, tone }) => ({
        key: status,
        label: `bkash_payment.status.${status}`,
        icon,
        tone,
        amount: reports?.[status] ?? 0,
      }))}
      layout="toolbar"
      density={density}
    />
  );
};

export default BkashPaymentReportsChips;
