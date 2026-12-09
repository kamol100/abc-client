import { toNumber } from "@/lib/helper/helper";

/** Money in, in the order the statement shows it (same keys as the API). */
export const IN_SOURCES = ["bill", "advance", "reseller_recharge", "company_recharge", "other_in"] as const;
/** Money out that leaves the books (transfers are listed apart). */
export const OUT_SOURCES = ["salary", "expense", "withdraw"] as const;

export type InSource = (typeof IN_SOURCES)[number];
export type OutSource = (typeof OUT_SOURCES)[number];
export type StatementSource = InSource | OutSource;

export type SourceLine = { amount: number | string; count: number | string };

export type StatementFund = {
  id: string;
  name: string;
  staff: string | null;
  opening: number;
  collected: number;
  received: number;
  in: number;
  handed_over: number;
  withdrawn: number;
  expense: number;
  salary: number;
  out: number;
  closing: number;
  balance: number;
  /** False when the balance is not what the fund's transactions add up to. */
  proven: boolean;
  sources?: Partial<Record<StatementSource, SourceLine>> | null;
};

export type StatementFundRef = { id: string; name: string };

export type StatementTransfer = {
  id: string;
  tns_id: string | null;
  from: StatementFundRef | null;
  to: StatementFundRef | null;
  amount: number;
  /** Who recorded the transfer (null on a pull from the bKash fund). */
  by: string | null;
  /** On a pull from the bKash fund: whose bKash collection it took. */
  collection_of?: string | null;
  date: string;
  at: string | null;
};

export type StatementPayload = {
  from: string;
  to: string;
  funds: StatementFund[];
  transfers?: StatementTransfer[] | null;
};

/* Sums are kept in paisa so 0.1 + 0.2 never shows as 0.30000000000000004. */
const paisa = (value: number | string | null | undefined): number => Math.round(toNumber(value) * 100);
const taka = (value: number): number => value / 100;

// ─── Option B: the cash book ─────────────────────────────────────────

export type CashBookGroupKey = StatementSource | "transfer_in" | "transfer_out";

export type CashBookPart = { id: string; name: string; staff: string | null; amount: number; count: number };

export type CashBookGroup = {
  key: CashBookGroupKey;
  amount: number;
  count: number;
  /** Share of its side (received or paid), 0 to 100. */
  share: number;
  /** Per fund, biggest first. */
  parts: CashBookPart[];
};

export type CashBook = {
  opening: number;
  closing: number;
  received: CashBookGroup[];
  paid: CashBookGroup[];
  receivedTotal: number;
  paidTotal: number;
  /** opening + received: the Received side's own total. */
  receivedSide: number;
  /** paid + closing: the Paid side's own total. */
  paidSide: number;
  /** The two sides agree. When they do not, the page says so instead of hiding it. */
  balanced: boolean;
  closingByFund: { id: string; name: string; amount: number }[];
  /** Transfers between two of the shown funds: they only moved money. */
  transfers: StatementTransfer[];
};

type PartInput = { id: string; name: string; staff: string | null; paisa: number; count: number };

const groupOf = (key: CashBookGroupKey, inputs: PartInput[]): Omit<CashBookGroup, "share"> | null => {
  const parts = inputs.filter((part) => part.paisa > 0).sort((a, b) => b.paisa - a.paisa);
  if (parts.length === 0) return null;
  const total = parts.reduce((sum, part) => sum + part.paisa, 0);
  return {
    key,
    amount: total,
    count: parts.reduce((sum, part) => sum + part.count, 0),
    parts: parts.map(({ paisa: amount, ...part }) => ({ ...part, amount: taka(amount) })),
  };
};

const withShares = (groups: Omit<CashBookGroup, "share">[]): { groups: CashBookGroup[]; total: number } => {
  const total = groups.reduce((sum, group) => sum + group.amount, 0);
  return {
    total,
    groups: groups.map((group) => ({
      ...group,
      share: total > 0 ? Math.round((group.amount / total) * 1000) / 10 : 0,
      amount: taka(group.amount),
    })),
  };
};

/** Transfers with one end among the funds and the other outside, summed per fund on that end. */
const outsideTransfers = (
  funds: StatementFund[],
  transfers: StatementTransfer[],
  direction: "in" | "out",
): PartInput[] => {
  const ids = new Set(funds.map((fund) => fund.id));
  return funds.map((fund) => {
    const matching = transfers.filter((transfer) => {
      const mine = direction === "in" ? transfer.to?.id : transfer.from?.id;
      const other = direction === "in" ? transfer.from?.id : transfer.to?.id;
      return mine === fund.id && !(other && ids.has(other));
    });
    return {
      id: fund.id,
      name: fund.name,
      staff: fund.staff,
      paisa: matching.reduce((sum, transfer) => sum + paisa(transfer.amount), 0),
      count: matching.length,
    };
  });
};

const sourceParts = (funds: StatementFund[], source: StatementSource): PartInput[] =>
  funds.map((fund) => ({
    id: fund.id,
    name: fund.name,
    staff: fund.staff,
    paisa: paisa(fund.sources?.[source]?.amount),
    count: toNumber(fund.sources?.[source]?.count),
  }));

/**
 * Received and paid, like a paper cash book. Transfers between the shown funds
 * cancel out and are listed apart; a transfer from or to a fund that is not
 * shown is real money in or out for these funds, so it is a line of its own.
 */
export function buildCashBook(funds: StatementFund[], transfers: StatementTransfer[] = []): CashBook {
  const ids = new Set(funds.map((fund) => fund.id));
  const received = withShares(
    [
      ...IN_SOURCES.map((source) => groupOf(source, sourceParts(funds, source))),
      groupOf("transfer_in", outsideTransfers(funds, transfers, "in")),
    ].filter((group): group is Omit<CashBookGroup, "share"> => group !== null),
  );
  const paid = withShares(
    [
      ...OUT_SOURCES.map((source) => groupOf(source, sourceParts(funds, source))),
      groupOf("transfer_out", outsideTransfers(funds, transfers, "out")),
    ].filter((group): group is Omit<CashBookGroup, "share"> => group !== null),
  );
  const opening = funds.reduce((sum, fund) => sum + paisa(fund.opening), 0);
  const closing = funds.reduce((sum, fund) => sum + paisa(fund.closing), 0);

  return {
    opening: taka(opening),
    closing: taka(closing),
    received: received.groups,
    paid: paid.groups,
    receivedTotal: taka(received.total),
    paidTotal: taka(paid.total),
    receivedSide: taka(opening + received.total),
    paidSide: taka(paid.total + closing),
    balanced: opening + received.total === paid.total + closing,
    closingByFund: funds
      .map((fund) => ({ id: fund.id, name: fund.name, amount: taka(paisa(fund.closing)) }))
      .sort((a, b) => b.amount - a.amount),
    transfers: transfers.filter(
      (transfer) => transfer.from && transfer.to && ids.has(transfer.from.id) && ids.has(transfer.to.id),
    ),
  };
}

// ─── Option C: one card per fund ─────────────────────────────────────

export type FundCardLine =
  | { kind: "in" | "out"; source: StatementSource; amount: number; count: number }
  | { kind: "transfer_in" | "transfer_out"; fund: string; amount: number; count: number };

export type FundCard = {
  id: string;
  name: string;
  staff: string | null;
  opening: number;
  closing: number;
  /** closing − opening */
  net: number;
  /** Share of the money held (funds above zero), 0 to 100; 0 for a fund at or below zero. */
  share: number;
  proven: boolean;
  balance: number;
  lines: FundCardLine[];
};

/** `closing` is the signed total, as in the cash book; a fund below zero lowers it. */
export type FundCards = { cards: FundCard[]; closing: number; net: number };

/** Transfers of one fund, one line per other fund. */
const transferLines = (
  fund: StatementFund,
  transfers: StatementTransfer[],
  kind: "transfer_in" | "transfer_out",
): FundCardLine[] => {
  const byFund = new Map<string, { paisa: number; count: number }>();
  for (const transfer of transfers) {
    const mine = kind === "transfer_in" ? transfer.to : transfer.from;
    const other = kind === "transfer_in" ? transfer.from : transfer.to;
    if (mine?.id !== fund.id) continue;
    const name = other?.name ?? "—";
    const line = byFund.get(name) ?? { paisa: 0, count: 0 };
    byFund.set(name, { paisa: line.paisa + paisa(transfer.amount), count: line.count + 1 });
  }
  return [...byFund.entries()].map(([name, line]) => ({
    kind,
    fund: name,
    amount: taka(line.paisa),
    count: line.count,
  }));
};

/** Each fund from its opening to its closing, with what moved it. */
export function buildFundCards(funds: StatementFund[], transfers: StatementTransfer[] = []): FundCards {
  const closing = funds.reduce((sum, fund) => sum + paisa(fund.closing), 0);
  const opening = funds.reduce((sum, fund) => sum + paisa(fund.opening), 0);
  // The bar shows where the money is held, so only funds above zero take room in it.
  const held = funds.reduce((sum, fund) => sum + Math.max(0, paisa(fund.closing)), 0);

  const cards = funds.map((fund): FundCard => {
    const sourceLine = (kind: "in" | "out", source: StatementSource): FundCardLine[] => {
      const amount = paisa(fund.sources?.[source]?.amount);
      return amount > 0 ? [{ kind, source, amount: taka(amount), count: toNumber(fund.sources?.[source]?.count) }] : [];
    };
    return {
      id: fund.id,
      name: fund.name,
      staff: fund.staff,
      opening: taka(paisa(fund.opening)),
      closing: taka(paisa(fund.closing)),
      net: taka(paisa(fund.closing) - paisa(fund.opening)),
      share: held > 0 ? Math.round((Math.max(0, paisa(fund.closing)) / held) * 1000) / 10 : 0,
      proven: fund.proven,
      balance: toNumber(fund.balance),
      lines: [
        ...IN_SOURCES.flatMap((source) => sourceLine("in", source)),
        ...transferLines(fund, transfers, "transfer_in"),
        ...OUT_SOURCES.flatMap((source) => sourceLine("out", source)),
        ...transferLines(fund, transfers, "transfer_out"),
      ],
    };
  });

  return {
    cards: [...cards].sort((a, b) => b.closing - a.closing),
    closing: taka(closing),
    net: taka(closing - opening),
  };
}

/** The funds to show: every fund, or the one picked in the fund filter. */
export const pickFunds = (funds: StatementFund[], fundId: string): StatementFund[] =>
  fundId === "all" ? funds : funds.filter((fund) => fund.id === fundId);
