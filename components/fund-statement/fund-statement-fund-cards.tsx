"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, CircleAlert } from "lucide-react";
import Card from "@/components/card";
import MyTooltip from "@/components/my-tooltip";
import Money from "@/components/fund-statement/fund-statement-money";
import { BkashHolders, BkashSplitBar, Swatch, fundBg } from "@/components/fund-statement/fund-statement-bkash";
import { TransferList } from "@/components/fund-statement/fund-statement-cash-book";
import type { FundCard, FundCardLine, FundCards, StatementTransfer } from "@/components/fund-statement/fund-statement-model";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

const LINE_SIGN: Record<FundCardLine["kind"], string> = { in: "+", out: "−", transfer_in: "←", transfer_out: "→" };

const LINE_TONE: Record<FundCardLine["kind"], string> = {
  in: "theme-tone-success",
  out: "theme-tone-danger",
  transfer_in: "text-muted-foreground",
  transfer_out: "text-muted-foreground",
};

const CardLine: FC<{ line: FundCardLine }> = ({ line }) => {
  const { t } = useTranslation();
  const label =
    "source" in line
      ? t(`fund_statement.sources.${line.source}`)
      : t(`fund_statement.cards.${line.kind === "transfer_in" ? "from_fund" : "to_fund"}`, { fund: line.fund });

  return (
    <li className="flex justify-between gap-3 text-[13px]">
      <span className="min-w-0 truncate">
        <span className={cn("inline-block w-5 font-semibold", LINE_TONE[line.kind])} aria-hidden="true">
          {LINE_SIGN[line.kind]}
        </span>
        <span className={cn(line.kind.startsWith("transfer") && "capitalize")}>{label}</span>
        <span className="text-muted-foreground"> · {line.count}</span>
      </span>
      <Money amount={line.amount} className={cn("font-medium", LINE_TONE[line.kind])} />
    </li>
  );
};

const FundCardView: FC<{ card: FundCard }> = ({ card }) => {
  const { t } = useTranslation();

  return (
    <Card className="flex flex-col gap-2.5 p-4 print:break-inside-avoid">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Swatch tone={card.tone} className="mt-1.5" />
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold capitalize">{card.name}</h3>
            <p className="truncate text-xs text-muted-foreground">{card.staff ?? t("fund.statement.no_staff")}</p>
          </div>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
            card.net > 0 ? "theme-badge-success" : card.net < 0 ? "theme-badge-danger" : "bg-muted text-muted-foreground",
          )}
        >
          {card.net > 0 ? "▲ " : card.net < 0 ? "▼ " : ""}
          <Money amount={Math.abs(card.net)} />
        </span>
      </div>

      <div className="flex flex-wrap items-baseline gap-2">
        <Money amount={card.opening} className="text-[13px] text-muted-foreground" />
        <ArrowRight className="size-4 self-center text-muted-foreground" aria-label={t("fund_statement.cards.to_closing")} />
        <Money amount={card.closing} className={cn("text-2xl font-bold", card.closing < 0 && "theme-tone-danger")} />
        {!card.proven && (
          <MyTooltip content={t("fund.statement.not_proven_hint", { balance: formatMoney(card.balance) })}>
            <span className="theme-tone-danger inline-flex items-center gap-1 self-center text-xs font-medium">
              <CircleAlert className="size-3.5" />
              {t("fund.statement.not_proven")}
            </span>
          </MyTooltip>
        )}
      </div>

      {card.bkash && (
        <div className="space-y-2" aria-label={t("fund_statement.bkash.holds_title")}>
          <BkashSplitBar split={card.bkash} closing={card.closing} tone={card.tone} />
          <BkashHolders split={card.bkash} tone={card.tone} showCollected />
        </div>
      )}

      <ul className="flex flex-col gap-1.5 border-t pt-2.5">
        {card.lines.length === 0 ? (
          <li className="text-[13px] text-muted-foreground">{t("fund_statement.cards.no_movement")}</li>
        ) : (
          card.lines.map((line) => (
            <CardLine key={`${line.kind}-${"source" in line ? line.source : line.fund}`} line={line} />
          ))
        )}
      </ul>
    </Card>
  );
};

/** Option C: where the money is now, then one card per fund. */
const FundStatementFundCards: FC<{ view: FundCards; transfers: StatementTransfer[] }> = ({ view, transfers }) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <Card className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">{t("fund_statement.cards.where_money")}</h2>
          <p className="text-sm">
            <span className="text-muted-foreground">{t("fund_statement.cash_book.total")} </span>
            <Money amount={view.closing} className={cn("font-bold", view.closing < 0 && "theme-tone-danger")} />
            {view.net !== 0 && (
              <span className={cn("ml-2 font-medium", view.net > 0 ? "theme-tone-success" : "theme-tone-danger")}>
                {view.net > 0 ? "▲ " : "▼ "}
                <Money amount={Math.abs(view.net)} />
              </span>
            )}
          </p>
        </div>
        <div className="mt-3 flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          {view.cards.flatMap((card) => {
            if (card.share <= 0) return [];
            // Widths are the fund's share of all money: data, so they cannot be Tailwind classes.
            // bKash money staff still hold is striped inside the bKash segment.
            const own = card.share - card.staffShare;
            return [
              own > 0 && <div key={card.id} className={fundBg(card.tone)} style={{ width: `${own}%` }} />,
              card.staffShare > 0 && (
                <div
                  key={`${card.id}-staff`}
                  className={cn(fundBg(card.tone), "fund-stripes")}
                  style={{ width: `${card.staffShare}%` }}
                />
              ),
            ].filter(Boolean);
          })}
        </div>
        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {view.cards.map((card) => (
            <li key={card.id} className="flex items-center gap-1.5">
              {card.closing < 0 ? (
                <span className="size-2.5 rounded-sm border border-destructive" aria-hidden="true" />
              ) : (
                <Swatch tone={card.tone} />
              )}
              <span className="capitalize">{card.name}</span>
              <Money amount={card.closing} className={cn("font-medium", card.closing < 0 && "theme-tone-danger")} />
              {card.bkash && card.bkash.staff_total > 0 && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  ·
                  <Swatch tone={card.tone} striped />
                  {t("fund_statement.bkash.with_staff", { amount: formatMoney(card.bkash.staff_total, 2) })}
                </span>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-2">
        {view.cards.map((card) => (
          <FundCardView key={card.id} card={card} />
        ))}
      </div>

      <TransferList transfers={transfers} />
    </div>
  );
};

export default FundStatementFundCards;
