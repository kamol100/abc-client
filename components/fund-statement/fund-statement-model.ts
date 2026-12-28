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
  /** Only on a bKash fund: whose money it holds at the end of the period. */
  bkash?: BkashSplit | null;
};

export type BkashCollector = {
  id: number;
  name: string;
  /** What they still have to hand over at the end of the period. */
  share: number;
  /** What they collected through bKash in the period. */
  collected: number;
  collected_count: number;
  handed_over: number;
};

/**
 * The bKash fund at the end of the period: each collector's share plus
 * `online` (paid online, reseller recharges: money nobody hands over).
 */
export type BkashSplit = {
  staff: BkashCollector[];
  staff_total: number;
  /** Below zero only when the shares add up to more than the balance (`balanced` false). */
  online: number;
  online_collected: number;
  online_count: number;
  balanced: boolean;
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

/**
 * Who collected money into a fund in the period. `staff_id` and `name` are null for money
 * nobody on the staff collected (paid online, a reseller's own recharge).
 */
export type StatementCollectorLine = {
  staff_id: number | null;
  name: string | null;
  /** The fund's id, as in `funds`. */
  fund: string;
  bkash: boolean;
  amount: number | string;
  count: number | string;
};

export type StatementPayload = {
  from: string;
  to: string;
  funds: StatementFund[];
  transfers?: StatementTransfer[] | null;
  collectors?: StatementCollectorLine[] | null;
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
  /** The shown bKash funds, each with whose money it holds. */
  bkash: BkashFund[];
};

export type BkashFund = { id: string; name: string; closing: number; split: BkashSplit };

const bkashFunds = (funds: StatementFund[]): BkashFund[] =>
  funds.flatMap((fund) =>
    fund.bkash ? [{ id: fund.id, name: fund.name, closing: taka(paisa(fund.closing)), split: fund.bkash }] : [],
  );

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
    bkash: bkashFunds(funds),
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
  /** Colour slot in the fund palette (0–5), by position; the same in the bar, legend and card. */
  tone: number;
  /** Only on a bKash fund. */
  bkash: BkashSplit | null;
  /**
   * Of `share`, the part staff still hold (bKash): striped in the bar.
   * 0 for every other fund.
   */
  staffShare: number;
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

/**
 * The part of the bar that is bKash money staff still hold: their shares, as
 * a share of all money held, never more than the fund's own part of the bar.
 */
const staffShareOf = (fund: StatementFund, held: number): number => {
  const closing = Math.max(0, paisa(fund.closing));
  if (!fund.bkash || held <= 0 || closing <= 0) return 0;
  const staff = Math.min(paisa(fund.bkash.staff_total), closing);
  return Math.round((staff / held) * 1000) / 10;
};

/** Each fund from its opening to its closing, with what moved it. */
export function buildFundCards(funds: StatementFund[], transfers: StatementTransfer[] = []): FundCards {
  const closing = funds.reduce((sum, fund) => sum + paisa(fund.closing), 0);
  const opening = funds.reduce((sum, fund) => sum + paisa(fund.opening), 0);
  // The bar shows where the money is held, so only funds above zero take room in it.
  const held = funds.reduce((sum, fund) => sum + Math.max(0, paisa(fund.closing)), 0);

  const cards = funds.map((fund): Omit<FundCard, "tone"> & { tone?: number } => {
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
      bkash: fund.bkash ?? null,
      staffShare: staffShareOf(fund, held),
      lines: [
        ...IN_SOURCES.flatMap((source) => sourceLine("in", source)),
        ...transferLines(fund, transfers, "transfer_in"),
        ...OUT_SOURCES.flatMap((source) => sourceLine("out", source)),
        ...transferLines(fund, transfers, "transfer_out"),
      ],
    };
  });

  return {
    cards: [...cards].sort((a, b) => b.closing - a.closing).map((card, index) => ({ ...card, tone: index })),
    closing: taka(closing),
    net: taka(closing - opening),
  };
}

// ─── Collection: by fund and by collector ────────────────────────────

export type CollectionFund = { id: string; name: string; staff: string | null; amount: number };

export type CollectionCollector = {
  /** The staff id, or "online" for money nobody on the staff collected. */
  key: string;
  name: string | null;
  /** Taken in cash, into a fund that is not bKash. */
  cash: number;
  /** Taken through bKash: it sits in the bKash fund. */
  bkash: number;
  total: number;
  count: number;
};

export type Collection = {
  /** Money that went into each fund (not transfers), biggest first; funds with none are left out. */
  funds: CollectionFund[];
  fundTotal: number;
  /** The same money by who took it, biggest first, with online money last. */
  collectors: CollectionCollector[];
  /** Deposits with no payment: nobody collected them, so they are in `fundTotal` only. */
  other: number;
  collectorTotal: number;
  /** by collector + other deposits = by fund. When not, the page says so. */
  balanced: boolean;
  /** False when the server sent no collector lines (an older API): only the funds are shown. */
  byCollector: boolean;
};

/**
 * The period's collection seen two ways. A fund's figure is the money that went into it; a
 * collector's figure is everything they took, also through bKash (which sits in the bKash fund).
 * So a collector's total is their own fund's figure plus their bKash collection.
 */
export function buildCollection(funds: StatementFund[], lines: StatementCollectorLine[] | null = null): Collection {
  const ids = new Set(funds.map((fund) => fund.id));
  const byFund = funds
    .map((fund) => ({ id: fund.id, name: fund.name, staff: fund.staff, paisa: paisa(fund.collected) }))
    .filter((fund) => fund.paisa > 0)
    .sort((a, b) => b.paisa - a.paisa);
  const fundTotal = byFund.reduce((sum, fund) => sum + fund.paisa, 0);
  const other = funds.reduce((sum, fund) => sum + paisa(fund.sources?.other_in?.amount), 0);

  const byCollector = new Map<string, { name: string | null; cash: number; bkash: number; count: number }>();
  for (const line of lines ?? []) {
    if (!ids.has(line.fund)) continue;
    const key = line.staff_id === null ? "online" : String(line.staff_id);
    const entry = byCollector.get(key) ?? { name: line.name, cash: 0, bkash: 0, count: 0 };
    if (line.bkash) entry.bkash += paisa(line.amount);
    else entry.cash += paisa(line.amount);
    entry.count += toNumber(line.count);
    byCollector.set(key, entry);
  }
  const collectors = [...byCollector.entries()]
    .map(([key, entry]) => ({ key, ...entry, total: entry.cash + entry.bkash }))
    .filter((entry) => entry.total > 0)
    .sort((a, b) => Number(a.key === "online") - Number(b.key === "online") || b.total - a.total);
  const collectorTotal = collectors.reduce((sum, entry) => sum + entry.total, 0);

  return {
    funds: byFund.map(({ paisa: amount, ...fund }) => ({ ...fund, amount: taka(amount) })),
    fundTotal: taka(fundTotal),
    collectors: collectors.map((entry) => ({
      ...entry,
      cash: taka(entry.cash),
      bkash: taka(entry.bkash),
      total: taka(entry.total),
    })),
    other: taka(other),
    collectorTotal: taka(collectorTotal),
    balanced: lines === null || collectorTotal + other === fundTotal,
    byCollector: lines !== null,
  };
}

/** The fund palette has six colours; later funds share the last one. */
export const FUND_TONES = 6;
export const fundTone = (index: number): number => Math.min(index, FUND_TONES - 1);

/** The funds to show: every fund, or the one picked in the fund filter. */
export const pickFunds = (funds: StatementFund[], fundId: string): StatementFund[] =>
  fundId === "all" ? funds : funds.filter((fund) => fund.id === fundId);
