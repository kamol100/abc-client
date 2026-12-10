"use client";

import { FC } from "react";
import { DateRangeInput } from "@/components/controls/date-range-input";
import { fromDay, statementPeriod, toDay, type FundStatementPeriod } from "@/components/funds/fund-statement-period";
import { cn } from "@/lib/utils";

type FundStatementPeriodInputProps = {
  id: string;
  period: FundStatementPeriod;
  onChange: (period: FundStatementPeriod) => void;
  className?: string;
};

/**
 * The statement's from–to days in the app's range picker. A statement always
 * has a period, so clearing goes back to the default, today; the clear button
 * shows only when another period is picked. A one-day pick (Apply) is that day alone.
 */
const FundStatementPeriodInput: FC<FundStatementPeriodInputProps> = ({ id, period, onChange, className }) => {
  const today = statementPeriod("today", new Date());
  const isToday = period.from === today.from && period.to === today.to;

  return (
    <div className={cn("min-w-0", className)}>
      <DateRangeInput
        id={id}
        value={{ from: fromDay(period.from), to: fromDay(period.to) }}
        onChange={(range) => {
          if (!range?.from) return;
          onChange({ from: toDay(range.from), to: toDay(range.to ?? range.from) });
        }}
        onClear={() => onChange(statementPeriod("today", new Date()))}
        clearable={!isToday}
        hideIconWhenSelected={false}
      />
    </div>
  );
};

export default FundStatementPeriodInput;
