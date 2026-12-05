"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleAlert, CircleCheck, ScrollText } from "lucide-react";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import {
  isValidPeriod,
  matchingPreset,
  statementPeriod,
  type FundStatementPeriod,
  type FundStatementPreset,
} from "@/components/funds/fund-statement-period";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import MyTooltip from "@/components/my-tooltip";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

type StatementAmounts = {
  opening: number;
  collected: number;
  received: number;
  handed_over: number;
  withdrawn: number;
  expense: number;
  salary: number;
  closing: number;
};

type StatementFund = StatementAmounts & {
  id: string;
  name: string;
  staff: string | null;
  balance: number;
  /** False when the balance is not what the fund's transactions add up to. */
  proven: boolean;
};

type StatementPayload = {
  from: string;
  to: string;
  funds: StatementFund[];
  totals: StatementAmounts;
};

const PRESETS: FundStatementPreset[] = ["today", "month", "year"];

const AMOUNT_COLUMNS = ["opening", "collected", "received", "handed_over", "other_out", "closing"] as const;
type AmountColumn = (typeof AMOUNT_COLUMNS)[number];

const amountOf = (row: StatementAmounts, column: AmountColumn): number =>
  column === "other_out"
    ? toNumber(row.withdrawn) + toNumber(row.expense) + toNumber(row.salary)
    : toNumber(row[column]);

const amountClass = "text-right tabular-nums whitespace-nowrap";

const FundStatementBody: FC = () => {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<FundStatementPeriod>(() => statementPeriod("today", new Date()));
  const valid = isValidPeriod(period);
  const activePreset = useMemo(() => matchingPreset(period, new Date()), [period]);

  const { data, isLoading, isFetching, isError, refetch } = useApiQuery<ApiResponse<StatementPayload>>({
    queryKey: ["fund-statement"],
    url: "fund-statement",
    params: period,
    enabled: valid,
    // The last statement stays in place while another period loads.
    placeholderData: (previous) => previous,
  });

  const funds = data?.data?.funds ?? [];
  const totals = data?.data?.totals;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex gap-2">
          {PRESETS.map((preset) => (
            <MyButton
              key={preset}
              type="button"
              size="sm"
              variant={activePreset === preset ? "default" : "outline"}
              onClick={() => setPeriod(statementPeriod(preset, new Date()))}
            >
              {t(`fund.statement.presets.${preset}`)}
            </MyButton>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap items-end gap-2 sm:justify-end">
          {(["from", "to"] as const).map((edge) => (
            <label key={edge} className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{t(`fund.statement.${edge}`)}</span>
              <Input
                type="date"
                className="h-9 w-40"
                value={period[edge]}
                min={edge === "to" ? period.from : undefined}
                max={edge === "from" ? period.to : undefined}
                onChange={(event) => setPeriod((current) => ({ ...current, [edge]: event.target.value }))}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Fixed height: loading, an error and a short or long list all take the same room. */}
      <div
        className={cn(
          "h-[55vh] min-h-64 overflow-auto rounded-md border transition-opacity",
          isFetching && !isLoading && "opacity-60",
        )}
        aria-busy={isFetching}
      >
        {isError ? (
          <div role="alert" className="flex h-full flex-col items-center justify-center gap-2 text-destructive">
            <span>{t("fund.statement.load_error")}</span>
            <MyButton type="button" size="sm" onClick={() => void refetch()}>
              {t("fund.retry")}
            </MyButton>
          </div>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow>
                <TableHead className="min-w-40">{t("fund.statement.columns.fund")}</TableHead>
                {AMOUNT_COLUMNS.map((column) => (
                  <TableHead key={column} className={amountClass}>
                    {column === "other_out" ? (
                      <MyTooltip content="fund.statement.other_out_hint">
                        <span className="underline decoration-dotted underline-offset-4">
                          {t("fund.statement.columns.other_out")}
                        </span>
                      </MyTooltip>
                    ) : (
                      t(`fund.statement.columns.${column}`)
                    )}
                  </TableHead>
                ))}
                <TableHead className="whitespace-nowrap">{t("fund.statement.columns.check")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || !valid ? (
                Array.from({ length: 5 }, (_, index) => (
                  <TableRow key={index}>
                    <TableCell colSpan={AMOUNT_COLUMNS.length + 2}>
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : funds.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={AMOUNT_COLUMNS.length + 2} className="h-24 text-center text-muted-foreground">
                    {t("fund.statement.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                funds.map((fund) => (
                  <TableRow key={fund.id}>
                    <TableCell>
                      <p className="font-medium capitalize">{fund.name}</p>
                      <p className="text-xs text-muted-foreground">{fund.staff ?? t("fund.statement.no_staff")}</p>
                    </TableCell>
                    {AMOUNT_COLUMNS.map((column) => (
                      <TableCell key={column} className={cn(amountClass, column === "closing" && "font-semibold")}>
                        {formatMoney(amountOf(fund, column))}
                      </TableCell>
                    ))}
                    <TableCell className="whitespace-nowrap">
                      {fund.proven ? (
                        <span className="theme-tone-success inline-flex items-center gap-1 text-sm">
                          <CircleCheck className="size-4" />
                          {t("fund.statement.proven")}
                        </span>
                      ) : (
                        <MyTooltip
                          content={t("fund.statement.not_proven_hint", { balance: formatMoney(fund.balance) })}
                        >
                          <span className="theme-tone-danger inline-flex items-center gap-1 text-sm font-medium">
                            <CircleAlert className="size-4" />
                            {t("fund.statement.not_proven")}
                          </span>
                        </MyTooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            {totals && funds.length > 0 && (
              <TableFooter className="sticky bottom-0 bg-card">
                <TableRow>
                  <TableCell className="font-semibold">{t("fund.statement.total")}</TableCell>
                  {AMOUNT_COLUMNS.map((column) => (
                    <TableCell key={column} className={cn(amountClass, "font-semibold")}>
                      {formatMoney(amountOf(totals, column))}
                    </TableCell>
                  ))}
                  <TableCell />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        )}
      </div>
    </div>
  );
};

/** Toolbar button that opens the statement of every fund the user may see. */
const FundStatement: FC = () => {
  const { t } = useTranslation();

  return (
    <MyDialog
      title="fund.statement.title"
      description="fund.statement.description"
      size="5xl"
      trigger={
        <MyButton type="button" variant="outline" size="sm">
          <ScrollText />
          {t("fund.statement.open")}
        </MyButton>
      }
    >
      <FundStatementBody />
    </MyDialog>
  );
};

export default FundStatement;
