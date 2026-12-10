"use client";

import { FC, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, CircleAlert } from "lucide-react";
import Card from "@/components/card";
import Money from "@/components/fund-statement/fund-statement-money";
import { BkashHolders, BkashSplitBar, Swatch } from "@/components/fund-statement/fund-statement-bkash";
import type { BkashFund, CashBook, CashBookGroup, StatementTransfer } from "@/components/fund-statement/fund-statement-model";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

type Side = "received" | "paid";

/* The prototype's tones: green for money received, orange for money paid. */
const SIDE_BAR: Record<Side, string> = {
  received: "bg-[hsl(var(--statement-received))]",
  paid: "bg-[hsl(var(--statement-paid))]",
};
const SIDE_HEADER: Record<Side, string> = {
  received: "bg-[hsl(var(--statement-received)/0.1)]",
  paid: "bg-[hsl(var(--statement-paid)/0.1)]",
};

const GroupRow: FC<{ group: CashBookGroup; side: Side }> = ({ group, side }) => {
  const { t } = useTranslation();

  return (
    <li className="border-b px-4 py-3 sm:px-5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">
          {t(`fund_statement.sources.${group.key}`)}
          <span className="font-normal text-muted-foreground"> · {t("fund_statement.count", { count: group.count })}</span>
        </span>
        <Money
          amount={group.amount}
          className={cn("font-semibold", side === "received" ? "theme-tone-success" : "theme-tone-danger")}
        />
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-muted" aria-hidden="true">
        {/* Width is the group's share of its side: data, so it cannot be a Tailwind class. */}
        <div className={cn("h-1.5 rounded-full", SIDE_BAR[side])} style={{ width: `${group.share}%` }} />
      </div>
      <ul className="mt-1.5 space-y-1">
        {group.parts.map((part) => (
          <li key={part.id} className="flex justify-between gap-3 pl-3 text-xs text-muted-foreground sm:text-[13px]">
            <span className="truncate">
              <span className="capitalize">{part.name}</span>
              {part.staff && <span> · {part.staff}</span>}
            </span>
            <Money amount={part.amount} />
          </li>
        ))}
      </ul>
    </li>
  );
};

/** The fund's colour slot: its place among the closing balances (biggest first), as on the fund cards. */
const toneOf = (book: CashBook, fundId: string): number =>
  Math.max(0, book.closingByFund.findIndex((fund) => fund.id === fundId));

/** What came in through bKash in the period: per collector, and online. */
const BkashCollectedRow: FC<{ fund: BkashFund; named: boolean }> = ({ fund, named }) => {
  const { t } = useTranslation();
  const staff = fund.split.staff.filter((collector) => collector.collected > 0);
  if (staff.length === 0 && fund.split.online_collected <= 0) return null;

  return (
    <li className="border-b px-4 py-3 sm:px-5">
      <p className="text-sm font-medium">
        {t("fund_statement.bkash.collected_title")}
        {named && <span className="font-normal capitalize text-muted-foreground"> · {fund.name}</span>}
      </p>
      <ul className="mt-1.5 space-y-1">
        {fund.split.online_collected > 0 && (
          <li className="flex justify-between gap-3 pl-3 text-xs text-muted-foreground sm:text-[13px]">
            <span className="min-w-0 break-words">
              {t("fund_statement.bkash.online")} · {t("fund_statement.count", { count: fund.split.online_count })}
            </span>
            <Money amount={fund.split.online_collected} />
          </li>
        )}
        {staff.map((collector) => (
          <li key={collector.id} className="flex justify-between gap-3 pl-3 text-xs text-muted-foreground sm:text-[13px]">
            <span className="min-w-0 break-words">
              {collector.name} · {t("fund_statement.count", { count: collector.collected_count })}
            </span>
            <Money amount={collector.collected} />
          </li>
        ))}
      </ul>
    </li>
  );
};

const BalanceRow: FC<{ label: string; amount: number; children?: ReactNode }> = ({ label, amount, children }) => (
  <li className="border-b bg-muted/40 px-4 py-3 sm:px-5">
    <div className="flex justify-between gap-3 text-sm">
      <span className="font-medium">{label}</span>
      <Money amount={amount} className="font-semibold" />
    </div>
    {children}
  </li>
);

const SideCard: FC<{ side: Side; book: CashBook }> = ({ side, book }) => {
  const { t } = useTranslation();
  const groups = side === "received" ? book.received : book.paid;
  const periodTotal = side === "received" ? book.receivedTotal : book.paidTotal;

  return (
    <Card className="flex flex-col overflow-hidden print:break-inside-avoid">
      <div className={cn("flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-5", SIDE_HEADER[side])}>
        <h2 className="text-base font-semibold">{t(`fund_statement.cash_book.${side}`)}</h2>
        <span className={cn("text-sm font-medium", side === "received" ? "theme-tone-success" : "theme-tone-danger")}>
          {side === "received" ? "+ " : "− "}
          <Money amount={periodTotal} />
        </span>
      </div>
      <ul className="flex-1">
        {side === "received" && <BalanceRow label={t("fund_statement.cash_book.opening")} amount={book.opening} />}
        {groups.length === 0 ? (
          <li className="border-b px-4 py-6 text-center text-sm text-muted-foreground sm:px-5">
            {t(`fund_statement.cash_book.nothing_${side}`)}
          </li>
        ) : (
          groups.map((group) => <GroupRow key={group.key} group={group} side={side} />)
        )}
        {side === "received" &&
          book.bkash.map((fund) => <BkashCollectedRow key={fund.id} fund={fund} named={book.bkash.length > 1} />)}
        {side === "paid" && (
          <BalanceRow label={t("fund_statement.cash_book.closing")} amount={book.closing}>
            {book.closingByFund.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {book.closingByFund.map((fund, index) => (
                  <span key={fund.id} className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2 py-0.5 text-xs">
                    <Swatch tone={index} />
                    <span className="capitalize">{fund.name}</span> <Money amount={fund.amount} className="font-semibold" />
                  </span>
                ))}
              </div>
            )}
            {book.bkash.map((fund) => (
              <div key={fund.id} className="mt-3 space-y-2 rounded-md border bg-background p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("fund_statement.bkash.holds_title")}
                  {book.bkash.length > 1 && <span className="capitalize"> · {fund.name}</span>}
                </p>
                <BkashSplitBar split={fund.split} closing={fund.closing} tone={toneOf(book, fund.id)} />
                <BkashHolders split={fund.split} tone={toneOf(book, fund.id)} />
              </div>
            ))}
          </BalanceRow>
        )}
      </ul>
      <div className="flex justify-between gap-3 border-t-2 px-4 py-3 text-[15px] font-bold sm:px-5">
        <span>{t("fund_statement.cash_book.total")}</span>
        {/* Each side adds up its own lines, so a gap between them is never hidden. */}
        <Money amount={side === "received" ? book.receivedSide : book.paidSide} />
      </div>
    </Card>
  );
};

export const TransferList: FC<{ transfers: StatementTransfer[] }> = ({ transfers }) => {
  const { t } = useTranslation();

  return (
    <Card className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{t("fund_statement.transfers.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("fund_statement.transfers.hint")}</p>
      </div>
      {transfers.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("fund_statement.transfers.empty")}</p>
      ) : (
        <ul className="mt-2">
          {transfers.map((transfer) => (
            <li key={transfer.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2.5 text-sm first:border-t-0">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="capitalize">{transfer.from?.name ?? "—"}</span>
                <ArrowRight className="size-3.5 text-muted-foreground" aria-label={t("fund_statement.transfers.to")} />
                <span className="capitalize">{transfer.to?.name ?? "—"}</span>
                <span className="text-muted-foreground">
                  · {transfer.at ?? transfer.date}
                  {transfer.collection_of ? (
                    <> · {t("fund_statement.transfers.collection_of", { name: transfer.collection_of })}</>
                  ) : (
                    transfer.by && <> · {t("fund_statement.transfers.by", { name: transfer.by })}</>
                  )}
                </span>
              </span>
              <Money amount={transfer.amount} className="font-semibold" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

/** Option B: received and paid side by side; both end on the same total. */
const FundStatementCashBook: FC<{ book: CashBook }> = ({ book }) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      {!book.balanced && (
        <div role="alert" className="theme-tone-danger flex items-start gap-2 rounded-lg border px-4 py-3 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            {t("fund_statement.cash_book.unbalanced", {
              amount: formatMoney(Math.abs(book.receivedSide - book.paidSide), 2),
            })}
          </span>
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2 print:grid-cols-2">
        <SideCard side="received" book={book} />
        <SideCard side="paid" book={book} />
      </div>
      <TransferList transfers={book.transfers} />
      <p className="text-sm text-muted-foreground">{t("fund_statement.cash_book.balance_note")}</p>
    </div>
  );
};

export default FundStatementCashBook;
