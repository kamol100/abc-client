"use client";

import { FC, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BookOpenText, LayoutGrid } from "lucide-react";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { isValidPeriod, statementPeriod, type FundStatementPeriod } from "@/components/funds/fund-statement-period";
import FundStatementToolbar from "@/components/fund-statement/fund-statement-toolbar";
import FundStatementCashBook from "@/components/fund-statement/fund-statement-cash-book";
import FundStatementFundCards from "@/components/fund-statement/fund-statement-fund-cards";
import FundStatementCollection from "@/components/fund-statement/fund-statement-collection";
import { buildCashBook, buildCollection, buildFundCards, pickFunds, type StatementPayload } from "@/components/fund-statement/fund-statement-model";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import { printElement } from "@/lib/print-element";
import { cn } from "@/lib/utils";

export type FundStatementLayout = "cash_book" | "fund_cards";

/** Placeholder in the shape of the cash book (both layouts start that tall). */
const StatementSkeleton: FC = () => (
  <div className="space-y-4" aria-hidden="true">
    <div className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-[26rem] w-full rounded-lg" />
      <Skeleton className="h-[26rem] w-full rounded-lg" />
    </div>
    <Skeleton className="h-28 w-full rounded-lg" />
    <Skeleton className="h-64 w-full rounded-lg" />
  </div>
);

/**
 * The fund statement page: what came into and went out of the funds in a
 * period. Shown as a cash book (default) or as one card per fund; one button
 * switches between the two. The fund filter works on the loaded answer, so
 * picking a fund needs no new request.
 */
const FundStatementView: FC = () => {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<FundStatementPeriod>(() => statementPeriod("today", new Date()));
  const [fundId, setFundId] = useState("all");
  const [layout, setLayout] = useState<FundStatementLayout>("cash_book");
  const valid = isValidPeriod(period);

  const { data, isLoading, isFetching, isError, refetch } = useApiQuery<ApiResponse<StatementPayload>>({
    queryKey: ["fund-statement", "page"],
    url: "fund-statement",
    params: period,
    pagination: false,
    enabled: valid,
    // The last statement stays in place while another period loads.
    placeholderData: (previous) => previous,
  });

  const allFunds = useMemo(() => data?.data?.funds ?? [], [data]);
  const transfers = useMemo(() => data?.data?.transfers ?? [], [data]);
  // A fund picked for an earlier period may be gone: fall back to every fund.
  const activeFundId = fundId === "all" || allFunds.some((fund) => fund.id === fundId) ? fundId : "all";
  const funds = useMemo(() => pickFunds(allFunds, activeFundId), [allFunds, activeFundId]);
  const shownTransfers = useMemo(() => {
    const ids = new Set(funds.map((fund) => fund.id));
    return transfers.filter((transfer) => ids.has(transfer.from?.id ?? "") || ids.has(transfer.to?.id ?? ""));
  }, [funds, transfers]);
  const cashBook = useMemo(() => buildCashBook(funds, transfers), [funds, transfers]);
  const fundCards = useMemo(() => buildFundCards(funds, transfers), [funds, transfers]);
  const collection = useMemo(() => buildCollection(funds, data?.data?.collectors ?? null), [funds, data]);

  const showCards = layout === "fund_cards";
  const printRef = useRef<HTMLDivElement>(null);
  const ready = valid && Boolean(data) && !isError && !isLoading && allFunds.length > 0;
  const fundLabel = activeFundId === "all" ? t("fund_statement.all_funds") : (funds[0]?.name ?? "");
  const handlePrint = () => {
    if (!printRef.current || !ready) return;
    printElement(printRef.current, `${t("fund_statement.title")} ${period.from} – ${period.to}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold sm:text-2xl">{t("fund_statement.title")}</h1>
          {/* One button in one place: it shows the other layout's icon. */}
          <MyButton
            type="button"
            variant="outline"
            size="icon"
            className="size-9"
            aria-label={t(showCards ? "fund_statement.switch.to_cash_book" : "fund_statement.switch.to_fund_cards")}
            tooltip={showCards ? "fund_statement.switch.to_cash_book" : "fund_statement.switch.to_fund_cards"}
            onClick={() => setLayout(showCards ? "cash_book" : "fund_cards")}
          >
            {showCards ? <BookOpenText /> : <LayoutGrid />}
          </MyButton>
        </div>
        <FundStatementToolbar
          period={period}
          onPeriodChange={setPeriod}
          fundId={activeFundId}
          onFundChange={setFundId}
          funds={allFunds}
          onPrint={handlePrint}
          printDisabled={!ready}
        />
      </div>

      <div
        ref={printRef}
        className={cn("min-h-[30rem] transition-opacity print:min-h-0", isFetching && !isLoading && "opacity-60")}
        aria-busy={isFetching}
      >
        {/* On paper only: what the page is, since the toolbar is not printed. */}
        <header className="mb-4 hidden print:block">
          <h1 className="text-xl font-semibold">{t("fund_statement.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("fund_statement.printed_for", { from: period.from, to: period.to, fund: fundLabel })}
          </p>
        </header>
        {isError ? (
          <div role="alert" className="flex min-h-[30rem] flex-col items-center justify-center gap-2 rounded-lg border text-destructive">
            <span>{t("fund.statement.load_error")}</span>
            <MyButton type="button" size="sm" onClick={() => void refetch()}>
              {t("fund.retry")}
            </MyButton>
          </div>
        ) : isLoading || !valid || !data ? (
          <StatementSkeleton />
        ) : allFunds.length === 0 ? (
          <div className="flex min-h-[30rem] items-center justify-center rounded-lg border text-muted-foreground">
            {t("fund.statement.empty")}
          </div>
        ) : (
          <div className="space-y-4">
            {showCards ? (
              <FundStatementFundCards view={fundCards} transfers={shownTransfers} />
            ) : (
              <FundStatementCashBook book={cashBook} />
            )}
            <FundStatementCollection collection={collection} />
          </div>
        )}
      </div>
    </div>
  );
};

export default FundStatementView;
