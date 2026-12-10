"use client";

import { FC, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import {
  matchingPreset,
  shiftPeriod,
  statementPeriod,
  toDay,
  type FundStatementPeriod,
  type FundStatementPreset,
} from "@/components/funds/fund-statement-period";
import MyButton from "@/components/my-button";
import FundStatementPeriodInput from "@/components/funds/fund-statement-period-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const PRESETS: FundStatementPreset[] = ["today", "yesterday", "last7", "month"];

type FundOption = { id: string; name: string };

type FundStatementToolbarProps = {
  period: FundStatementPeriod;
  onPeriodChange: (period: FundStatementPeriod) => void;
  fundId: string;
  onFundChange: (fundId: string) => void;
  funds: FundOption[];
  onPrint: () => void;
  /** Nothing to print yet (loading, error, no funds). */
  printDisabled: boolean;
};

/** Period presets, previous/next period, from–to days, the fund filter and Print. */
const FundStatementToolbar: FC<FundStatementToolbarProps> = ({
  period,
  onPeriodChange,
  fundId,
  onFundChange,
  funds,
  onPrint,
  printDisabled,
}) => {
  const { t } = useTranslation();
  const today = toDay(new Date());
  const activePreset = useMemo(() => matchingPreset(period, new Date()), [period]);
  const next = shiftPeriod(period, 1);

  return (
    <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
      <div className="inline-flex max-w-full overflow-x-auto rounded-md border bg-muted p-0.5" role="group" aria-label={t("fund_statement.period")}>
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={activePreset === preset}
            onClick={() => onPeriodChange(statementPeriod(preset, new Date()))}
            className={cn(
              "h-8 shrink-0 whitespace-nowrap rounded px-2.5 text-sm font-medium text-muted-foreground transition-colors sm:px-3",
              activePreset === preset && "bg-background text-foreground shadow-sm",
            )}
          >
            {t(`fund_statement.presets.${preset}`)}
          </button>
        ))}
      </div>

      {/* On a phone the period takes the row's free width, so the arrows never fall off the screen. */}
      <div className="flex w-full min-w-0 items-center gap-1 sm:w-auto">
        <MyButton
          type="button"
          variant="outline"
          size="icon"
          className="size-9 shrink-0"
          aria-label={t("fund_statement.previous")}
          onClick={() => onPeriodChange(shiftPeriod(period, -1))}
        >
          <ChevronLeft />
        </MyButton>
        <FundStatementPeriodInput
          id="fund-statement-period"
          period={period}
          onChange={onPeriodChange}
          className="flex-1 sm:w-60 sm:flex-none"
        />
        <MyButton
          type="button"
          variant="outline"
          size="icon"
          className="size-9 shrink-0"
          aria-label={t("fund_statement.next")}
          disabled={next.from > today}
          onClick={() => onPeriodChange(next)}
        >
          <ChevronRight />
        </MyButton>
      </div>

      <Select value={fundId} onValueChange={onFundChange}>
        <SelectTrigger className="h-9 w-full capitalize sm:w-44" aria-label={t("fund_statement.fund")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("fund_statement.all_funds")}</SelectItem>
          {funds.map((fund) => (
            <SelectItem key={fund.id} value={fund.id} className="capitalize">
              {fund.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <MyButton type="button" variant="outline" className="h-9" disabled={printDisabled} onClick={onPrint}>
        <Printer />
        {t("fund_statement.print")}
      </MyButton>
    </div>
  );
};

export default FundStatementToolbar;
