"use client";

import { FC } from "react";
import { DateRangeInput } from "@/components/controls/date-range-input";
import { fromDay, toDay, type FundStatementPeriod } from "@/components/funds/fund-statement-period";
import { cn } from "@/lib/utils";

type FundStatementPeriodInputProps = {
  id: string;
  period: FundStatementPeriod;
  onChange: (period: FundStatementPeriod) => void;
  className?: string;
};

/**
 * The statement's from–to days in the app's range picker. A statement always
 * has a period, so it cannot be cleared; a one-day pick (Apply) is that day alone.
 */
const FundStatementPeriodInput: FC<FundStatementPeriodInputProps> = ({ id, period, onChange, className }) => (
  <div className={cn("min-w-0", className)}>
    <DateRangeInput
      id={id}
      value={{ from: fromDay(period.from), to: fromDay(period.to) }}
      onChange={(range) => {
        if (!range?.from) return;
        onChange({ from: toDay(range.from), to: toDay(range.to ?? range.from) });
      }}
      onClear={() => undefined}
      clearable={false}
      hideIconWhenSelected={false}
    />
  </div>
);

export default FundStatementPeriodInput;
