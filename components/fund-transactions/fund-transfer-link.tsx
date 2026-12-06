"use client";

import { ArrowDown, ArrowUp, ArrowLeftRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Row, Table } from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import type { FundTransactionRow, TransferPair } from "@/components/fund-transactions/fund-transaction-type";

/** Where a transfer row's other row is drawn: right above it, right below it, or not next to it. */
export type TransferNeighbor = "above" | "below" | null;

/**
 * Finds the other row of a transfer among the rows on screen. Only a direct neighbour counts:
 * the bracket joins two touching rows. A filter, a page break or another row in between
 * leaves it `null`, and the Type cell names the other row instead.
 */
export const transferNeighbor = (
  row: Row<FundTransactionRow>,
  table: Table<FundTransactionRow>
): TransferNeighbor => {
  const pairId = row.original.transfer_pair?.id;
  if (pairId === undefined || pairId === null) return null;

  const rows = table.getRowModel().rows;
  const index = rows.findIndex((candidate) => candidate.id === row.id);
  if (index < 0) return null;

  const isPair = (candidate?: Row<FundTransactionRow>) =>
    candidate !== undefined && String(candidate.original.id) === String(pairId);

  if (isPair(rows[index - 1])) return "above";
  if (isPair(rows[index + 1])) return "below";
  return null;
};

/**
 * The left-gutter bracket joining the two rows of a transfer. The top row draws the upper
 * half (from its middle down), the bottom row the lower half and the arrow on the line
 * between them, pointing the way the money went.
 */
export const TransferBracket = ({
  neighbor,
  direction,
}: {
  neighbor: TransferNeighbor;
  direction?: TransferPair["direction"];
}) => {
  const { t } = useTranslation();
  if (!neighbor) return null;

  const isTop = neighbor === "below";
  // In the bottom row: money goes from the "out" row to the "in" row.
  const Arrow = direction === "out" ? ArrowUp : ArrowDown;

  return (
    <>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-3 right-0 border-l-2 border-[hsl(var(--warning-foreground)/0.55)]",
          isTop
            ? "top-1/2 bottom-0 rounded-tl-md border-t-2"
            : "top-0 bottom-1/2 rounded-bl-md border-b-2"
        )}
      />
      {!isTop && (
        <span
          role="img"
          aria-label={t("fund_transaction.transfer_pair.linked")}
          title={t("fund_transaction.transfer_pair.linked")}
          className="theme-badge-warning absolute -top-2.5 left-1.5 z-[1] flex size-5 items-center justify-center rounded-full ring-2 ring-background"
        >
          <Arrow className="size-3" strokeWidth={2.5} />
        </span>
      )}
    </>
  );
};

/**
 * Names the other row of a transfer under the Type badge, for when it is not drawn next to
 * this one: "to Bank · TNS-0048" or "from bKash · TNS-0047".
 */
export const TransferPairLine = ({ pair }: { pair: TransferPair }) => {
  const { t } = useTranslation();
  const key = pair.direction === "out" ? "fund_transaction.transfer_pair.to" : "fund_transaction.transfer_pair.from";

  return (
    <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
      <ArrowLeftRight className="size-3 shrink-0 text-[hsl(var(--warning-foreground))]" aria-hidden />
      <span className="truncate">
        {t(key, { fund: pair.fund?.name ?? "—", id: pair.tns_id ?? "—" })}
      </span>
    </span>
  );
};
