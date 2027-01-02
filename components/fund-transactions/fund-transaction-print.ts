import type { PrintReportConfig } from "@/components/data-table/print/print-report-types";
import type { FundTransactionRow } from "@/components/fund-transactions/fund-transaction-type";
import { capitalizeWords } from "@/components/funds/fund-print";
import { toNumber } from "@/lib/helper/helper";

/** Money into the fund: a deposit (the receiving row of a transfer is a deposit too). */
const isMoneyIn = (row: FundTransactionRow): boolean => row.transaction_type === "deposit";

type FundTransactionPrintOptions = {
  /** The list endpoint: all transactions, or one fund's (`fund-transactions/{uuid}`). */
  url: string;
  /** False in one fund's list: the fund column and filter are left out. */
  showFund: boolean;
};

/**
 * Print on a fund transactions list. The amount prints as two columns, Received and Paid,
 * so each total means something (the list's one amount column mixes money in and out).
 * Both follow the list's Amount column. Extras: the other fund of a transfer, the note.
 */
export function fundTransactionPrintReport({ url, showFund }: FundTransactionPrintOptions): PrintReportConfig<FundTransactionRow> {
  return {
    // One fund's list has other columns: its own saved settings.
    id: showFund ? "fund-transactions" : "fund-transactions-fund",
    title: "fund_transaction.title_plural",
    url,
    dateField: "created_at",
    columns: [
      { id: "tns_id", label: "fund_transaction.tns_id.label", listColumn: "tns_id", value: (row) => row.tns_id },
      { id: "created_at", label: "fund_transaction.created_at.label", listColumn: "created_at", value: (row) => row.created_at },
      ...(showFund
        ? [
            {
              id: "fund",
              label: "fund_transaction.fund.label",
              listColumn: "fund.name",
              groupable: true,
              value: (row: FundTransactionRow) => (row.fund?.name ? capitalizeWords(row.fund.name) : null),
            },
          ]
        : []),
      {
        id: "transaction_type",
        label: "fund_transaction.transaction_type.label",
        listColumn: "transaction_type",
        groupable: true,
        value: (row, t) => t(`fund_transaction.transaction_type.options.${row.transaction_type}`),
      },
      {
        id: "other_fund",
        label: "fund_transaction.transfer_pair.linked",
        value: (row, t) =>
          row.transfer_pair
            ? t(row.transfer_pair.direction === "out" ? "fund_transaction.transfer_pair.to" : "fund_transaction.transfer_pair.from", {
                fund: row.transfer_pair.fund?.name ? capitalizeWords(row.transfer_pair.fund.name) : "—",
                id: row.transfer_pair.tns_id ?? "—",
              })
            : null,
      },
      {
        id: "transaction_by",
        label: "fund_transaction.transaction_by.label",
        listColumn: "transaction_by",
        groupable: true,
        value: (row) => row.transaction_by?.name,
      },
      { id: "note", label: "fund_transaction.note.label", listColumn: "note", wrap: true, value: (row) => row.note },
      {
        id: "received",
        label: "fund_statement.cash_book.received",
        listColumn: "amount",
        money: true,
        value: (row) => (isMoneyIn(row) ? toNumber(row.amount) : null),
      },
      {
        id: "paid",
        label: "fund_statement.cash_book.paid",
        listColumn: "amount",
        money: true,
        value: (row) => (isMoneyIn(row) ? null : toNumber(row.amount)),
      },
    ],
  };
}
