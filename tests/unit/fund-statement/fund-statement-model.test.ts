import { describe, expect, it } from "vitest";
import {
  buildCashBook,
  buildCollection,
  buildFundCards,
  pickFunds,
  type BkashSplit,
  type StatementCollectorLine,
  type StatementFund,
  type StatementTransfer,
} from "@/components/fund-statement/fund-statement-model";

const fund = (id: string, values: Partial<StatementFund>): StatementFund => ({
  id,
  name: id,
  staff: null,
  opening: 0,
  collected: 0,
  received: 0,
  in: 0,
  handed_over: 0,
  withdrawn: 0,
  expense: 0,
  salary: 0,
  out: 0,
  closing: 0,
  balance: 0,
  proven: true,
  sources: {},
  ...values,
});

const transfer = (id: string, from: string, to: string, amount: number): StatementTransfer => ({
  id,
  tns_id: null,
  from: { id: from, name: from },
  to: { id: to, name: to },
  amount,
  by: null,
  date: "2026-12-09",
  at: null,
});

// The sample day of the prototypes, cut down: Rahim collects and hands over to the office.
const rahim = fund("rahim", {
  staff: "Rahim",
  opening: 12400,
  closing: 15900,
  sources: { bill: { amount: 16000, count: 21 }, advance: { amount: "2500", count: "4" } },
});
const office = fund("office", {
  opening: 48000,
  closing: 43500,
  sources: {
    reseller_recharge: { amount: 6000, count: 2 },
    salary: { amount: 18000, count: 3 },
    withdraw: { amount: 4000, count: 1 },
    expense: { amount: 3500, count: 1 },
  },
});
const handOver = transfer("t1", "rahim", "office", 15000);

describe("Fund statement cash book", () => {
  // ক্যাশ বইয়ে দুই দিকের মোট সমান হয় আর ফান্ডের মধ্যে ট্রান্সফার জমা-খরচে না গুনে আলাদা দেখায় কিনা যাচাই করি।
  it("Fund statement cash book: balances both sides and keeps transfers between shown funds apart", () => {
    const book = buildCashBook([rahim, office], [handOver]);

    expect(book.received.map((group) => [group.key, group.amount, group.count])).toEqual([
      ["bill", 16000, 21],
      ["advance", 2500, 4],
      ["reseller_recharge", 6000, 2],
    ]);
    expect(book.paid.map((group) => [group.key, group.amount])).toEqual([
      ["salary", 18000],
      ["expense", 3500],
      ["withdraw", 4000],
    ]);
    expect(book.opening + book.receivedTotal).toBe(book.paidTotal + book.closing);
    expect(book.receivedSide).toBe(84900);
    expect(book.paidSide).toBe(84900);
    expect(book.balanced).toBe(true);
    expect(book.transfers).toEqual([handOver]);
    expect(book.closingByFund.map((line) => line.id)).toEqual(["office", "rahim"]);
  });

  // একটি ফান্ড বাছাই করলে অন্য ফান্ডে পাঠানো টাকা খরচের দিকে নিজের লাইনে আসে, ফলে হিসাব মেলে কিনা যাচাই করি।
  it("Fund statement cash book: counts a transfer to a fund that is not shown as money out", () => {
    const book = buildCashBook([rahim], [handOver]);

    expect(book.paid).toEqual([
      expect.objectContaining({ key: "transfer_out", amount: 15000, count: 1, share: 100 }),
    ]);
    expect(book.transfers).toEqual([]);
    expect(book.opening + book.receivedTotal).toBe(book.paidTotal + book.closing);
  });

  // প্রতিটি দলের ভেতরে ফান্ডগুলো বড় থেকে ছোট ক্রমে আসে আর শূন্য অঙ্কের দল বাদ যায় কিনা যাচাই করি।
  it("Fund statement cash book: lists each group's funds biggest first and leaves out empty groups", () => {
    const karim = fund("karim", { sources: { bill: { amount: 9800, count: 9 } } });
    const book = buildCashBook([karim, rahim, office], []);

    expect(book.received[0].parts.map((part) => part.id)).toEqual(["rahim", "karim"]);
    expect(book.received.some((group) => group.key === "other_in")).toBe(false);
    expect(book.received[0].share).toBeCloseTo((25800 / 34300) * 100, 0);
  });
});

describe("Fund statement cash book check", () => {
  // কোনো কারণে দুই দিকের হিসাব না মিললে দুই দিকের নিজস্ব মোট আলাদা থাকে আর গরমিল ধরা পড়ে কিনা যাচাই করি।
  it("Fund statement cash book: totals each side from its own lines and flags sides that differ", () => {
    // Sources say 100 came in, but the fund's closing did not move: the sides must not show the same total.
    const book = buildCashBook([fund("cash", { opening: 0, closing: 0, sources: { other_in: { amount: 100, count: 1 } } })]);

    expect(book.receivedSide).toBe(100);
    expect(book.paidSide).toBe(0);
    expect(book.balanced).toBe(false);
  });
});

describe("Fund statement fund cards", () => {
  // অতীতের কোনো দিনে ফান্ড শূন্যের নিচে থাকলে মোট জের সেই ঋণাত্মক অঙ্ক ধরে, বারে শুধু ধনাত্মক ফান্ড জায়গা পায় কিনা যাচাই করি।
  it("Fund statement fund cards: keeps a fund below zero in the total and leaves it out of the bar", () => {
    const below = fund("below", { opening: 0, closing: -500 });
    const above = fund("above", { opening: 1000, closing: 1500 });
    const { cards, closing, net } = buildFundCards([below, above]);

    expect(closing).toBe(1000);
    expect(net).toBe(0);
    expect(cards.find((card) => card.id === "below")).toEqual(expect.objectContaining({ closing: -500, share: 0 }));
    expect(cards.find((card) => card.id === "above")?.share).toBe(100);
    expect(closing).toBe(buildCashBook([below, above]).closing);
  });

  // প্রতিটি ফান্ড কার্ডে শুরু থেকে শেষ জের, জমা, খরচ ও কোন ফান্ডে/থেকে ট্রান্সফার দেখায় কিনা যাচাই করি।
  it("Fund statement fund cards: shows each fund from opening to closing with what moved it", () => {
    const { cards, closing, net } = buildFundCards([rahim, office], [handOver]);

    expect(cards.map((card) => card.id)).toEqual(["office", "rahim"]);
    expect(closing).toBe(59400);
    expect(net).toBe(-1000);
    const rahimCard = cards.find((card) => card.id === "rahim");
    expect(rahimCard?.net).toBe(3500);
    expect(rahimCard?.lines).toEqual([
      { kind: "in", source: "bill", amount: 16000, count: 21 },
      { kind: "in", source: "advance", amount: 2500, count: 4 },
      { kind: "transfer_out", fund: "office", amount: 15000, count: 1 },
    ]);
    expect(cards.find((card) => card.id === "office")?.lines[1]).toEqual({
      kind: "transfer_in",
      fund: "rahim",
      amount: 15000,
      count: 1,
    });
    expect(cards.reduce((sum, card) => sum + card.share, 0)).toBeCloseTo(100, 0);
  });

  // "সব ফান্ড" বাছাইয়ে সব ফান্ড আর একটি ফান্ড বাছাইয়ে শুধু সেটি আসে কিনা যাচাই করি।
  it("Fund statement fund filter: keeps every fund for all and only the picked fund otherwise", () => {
    expect(pickFunds([rahim, office], "all")).toHaveLength(2);
    expect(pickFunds([rahim, office], "office")).toEqual([office]);
  });
});

// The bKash example: 2,000 in the fund, staff 1 holds 500, staff 2 holds 600, 900 came in online.
const split: BkashSplit = {
  staff: [
    { id: 2, name: "Staff 2", share: 600, collected: 600, collected_count: 2, handed_over: 0 },
    { id: 1, name: "Staff 1", share: 500, collected: 500, collected_count: 1, handed_over: 0 },
  ],
  staff_total: 1100,
  online: 900,
  online_collected: 900,
  online_count: 3,
  balanced: true,
};
const bkash = fund("bkash", { opening: 0, closing: 2000, sources: { bill: { amount: 2000, count: 6 } }, bkash: split });

describe("Fund statement bKash split", () => {
  // বিকাশ ফান্ডের যে অংশ এখনো স্টাফদের কাছে, সেটি "টাকা কোথায় আছে" বারে বিকাশের অংশের ভেতরে আলাদা (ডোরাকাটা) দেখায় কিনা যাচাই করি।
  it("Fund statement fund cards: marks the bKash money staff still hold inside the bKash part of the bar", () => {
    const cash = fund("cash", { opening: 0, closing: 2000 });
    const { cards } = buildFundCards([cash, bkash]);
    const bkashCard = cards.find((card) => card.id === "bkash");

    expect(bkashCard).toEqual(expect.objectContaining({ share: 50, staffShare: 27.5, bkash: split }));
    expect(cards.find((card) => card.id === "cash")).toEqual(expect.objectContaining({ share: 50, staffShare: 0, bkash: null }));
    expect(cards.map((card) => card.tone)).toEqual([0, 1]);
  });

  // স্টাফদের অংশ ব্যালেন্সের চেয়ে বেশি হলে বারে বিকাশের অংশের বাইরে যায় না কিনা যাচাই করি।
  it("Fund statement fund cards: never draws the staff part wider than the bKash fund itself", () => {
    const over = fund("bkash", { closing: 1000, bkash: { ...split, online: -100, balanced: false } });
    const card = buildFundCards([over]).cards[0];

    expect(card.share).toBe(100);
    expect(card.staffShare).toBe(100);
  });

  // ক্যাশ বইয়ে দেখানো প্রতিটি বিকাশ ফান্ড তার শেষ জের ও কার কাছে কত আছে সহ আসে কিনা যাচাই করি।
  it("Fund statement cash book: lists each shown bKash fund with its closing and who holds it", () => {
    const book = buildCashBook([rahim, bkash]);

    expect(book.bkash).toEqual([{ id: "bkash", name: "bkash", closing: 2000, split }]);
    expect(buildCashBook([rahim]).bkash).toEqual([]);
  });
});

// Mamun takes 1,000 cash into his own fund and 300 through bKash; 500 is paid online; 60 is a deposit with no payment.
const collectionFunds = [
  fund("mamun", { staff: "Mamun", collected: 1000 }),
  fund("bkash", { collected: 800 }),
  fund("office", { collected: 60, sources: { other_in: { amount: 60, count: 1 } } }),
  fund("bank", { collected: 0 }),
];
const collectorLines: StatementCollectorLine[] = [
  { staff_id: 59, name: "Mamun", fund: "mamun", bkash: false, amount: 1000, count: 4 },
  { staff_id: null, name: null, fund: "bkash", bkash: true, amount: 500, count: 2 },
  { staff_id: 59, name: "Mamun", fund: "bkash", bkash: true, amount: 300, count: 1 },
];

describe("Fund statement collection", () => {
  // কালেক্টরের মোট = নিজের ফান্ডে নগদ + বিকাশে তোলা টাকা, আর অনলাইন টাকা সবার শেষে আলাদা সারিতে আসে কিনা যাচাই করি।
  it("Fund statement collection: adds a collector's cash and bKash together and lists online money last", () => {
    const collection = buildCollection(collectionFunds, collectorLines);

    expect(collection.collectors).toEqual([
      { key: "59", name: "Mamun", cash: 1000, bkash: 300, total: 1300, count: 5 },
      { key: "online", name: null, cash: 0, bkash: 500, total: 500, count: 2 },
    ]);
  });

  // ফান্ড অনুযায়ী তালিকায় প্রতিটি ফান্ডে জমা টাকা বড় থেকে ছোট আসে, শূন্য ফান্ড বাদ যায় এবং দুই দিকের যোগফল মেলে কিনা যাচাই করি।
  it("Fund statement collection: lists the money that went into each fund and ties both sides to one total", () => {
    const collection = buildCollection(collectionFunds, collectorLines);

    expect(collection.funds).toEqual([
      { id: "mamun", name: "mamun", staff: "Mamun", amount: 1000 },
      { id: "bkash", name: "bkash", staff: null, amount: 800 },
      { id: "office", name: "office", staff: null, amount: 60 },
    ]);
    expect(collection.fundTotal).toBe(1860);
    expect(collection.collectorTotal).toBe(1800);
    expect(collection.other).toBe(60);
    expect(collection.balanced).toBe(true);
  });

  // একটি ফান্ড বাছাই করলে শুধু সেই ফান্ডের কালেকশন লাইন গোনা হয় কিনা যাচাই করি।
  it("Fund statement collection: counts only the lines of the picked fund", () => {
    const collection = buildCollection(pickFunds(collectionFunds, "bkash"), collectorLines);

    expect(collection.fundTotal).toBe(800);
    expect(collection.collectors.map((collector) => [collector.key, collector.total])).toEqual([
      ["59", 300],
      ["online", 500],
    ]);
    expect(collection.balanced).toBe(true);
  });

  // কালেক্টরদের যোগফল ফান্ডের সাথে না মিললে সেটি লুকানো হয় না কিনা যাচাই করি।
  it("Fund statement collection: says so when the collectors do not add up to the funds", () => {
    const collection = buildCollection(collectionFunds, collectorLines.slice(0, 2));

    expect(collection.balanced).toBe(false);
  });

  // পুরোনো সার্ভার কালেক্টর লাইন না পাঠালে শুধু ফান্ডের তালিকা থাকে এবং ভুল সতর্কবার্তা আসে না কিনা যাচাই করি।
  it("Fund statement collection: shows only the funds and no warning when the server sends no collector lines", () => {
    const collection = buildCollection(collectionFunds, null);

    expect(collection.byCollector).toBe(false);
    expect(collection.balanced).toBe(true);
    expect(collection.fundTotal).toBe(1860);
  });
});
