"use client";

import { FC, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CircleAlert } from "lucide-react";
import Card from "@/components/card";
import Money from "@/components/fund-statement/fund-statement-money";
import type { Collection } from "@/components/fund-statement/fund-statement-model";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

/** `detailCells` are the columns a phone has no room for: there they are hidden and `detail` sits under the label. */
const Row: FC<{
  label: ReactNode;
  cells: ReactNode[];
  strong?: boolean;
  muted?: boolean;
  detailCells?: number;
  detail?: ReactNode;
}> = ({ label, cells, strong, muted, detailCells = 0, detail }) => (
  <tr
    className={cn(
      "border-t",
      strong && "border-t-2 font-semibold",
      muted && "text-muted-foreground",
    )}
  >
    <th scope="row" className="py-2 pr-3 text-left font-normal">
      <span
        className={cn("block min-w-0 break-words", strong && "font-semibold")}
      >
        {label}
      </span>
      {detail && (
        <span className="mt-0.5 block text-xs text-muted-foreground sm:hidden">
          {detail}
        </span>
      )}
    </th>
    {cells.map((cell, index) => (
      <td
        key={index}
        className={cn(
          "py-2 pl-3 text-right align-top",
          index < detailCells && "hidden sm:table-cell",
        )}
      >
        {cell}
      </td>
    ))}
  </tr>
);

const HeadCell: FC<{
  children: ReactNode;
  left?: boolean;
  detail?: boolean;
}> = ({ children, left, detail }) => (
  <th
    scope="col"
    className={cn(
      "pb-2 text-xs font-medium text-muted-foreground",
      left ? "pr-3 text-left" : "pl-3 text-right",
      detail && "hidden sm:table-cell",
    )}
  >
    {children}
  </th>
);

/**
 * The period's collection seen two ways, side by side: the money that went into each fund
 * (the figure the fund list shows), and what each collector took, cash and bKash together
 * (the figure the collector's dashboard shows). Both add up to the same total.
 */
const FundStatementCollection: FC<{ collection: Collection }> = ({
  collection,
}) => {
  const { t } = useTranslation();
  const empty = collection.funds.length === 0;

  return (
    <Card className="px-4 py-4 sm:px-5 print:break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">
          {t("fund_statement.collection.title")}
        </h2>
        <Money
          amount={collection.fundTotal}
          className="theme-tone-success text-sm font-semibold"
        />
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("fund_statement.collection.hint")}
      </p>

      {empty ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("fund_statement.collection.empty")}
        </p>
      ) : (
        <div
          className={cn(
            "mt-4 grid gap-6",
            collection.byCollector && "lg:grid-cols-2",
          )}
        >
          <section className="min-w-0" aria-label={t("fund_statement.collection.by_fund")}>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <HeadCell left>
                    {t("fund_statement.collection.by_fund")}
                  </HeadCell>
                  <HeadCell>{t("fund_statement.collection.total")}</HeadCell>
                </tr>
              </thead>
              <tbody>
                {collection.funds.map((fund) => (
                  <Row
                    key={fund.id}
                    label={
                      <>
                        <span className="capitalize">{fund.name}</span>
                        {fund.staff && (
                          <span className="text-muted-foreground">
                            {" "}
                            · {fund.staff}
                          </span>
                        )}
                      </>
                    }
                    cells={[<Money key="amount" amount={fund.amount} />]}
                  />
                ))}
                <Row
                  strong
                  label={t("fund_statement.collection.total")}
                  cells={[<Money key="amount" amount={collection.fundTotal} />]}
                />
              </tbody>
            </table>
          </section>

          {collection.byCollector && (
            <section className="min-w-0" aria-label={t("fund_statement.collection.by_collector")}>
              {/* On a phone only the total has a column; cash and bKash sit under the name. */}
              <div>
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <HeadCell left>
                        {t("fund_statement.collection.by_collector")}
                      </HeadCell>
                      <HeadCell detail>
                        {t("fund_statement.collection.cash")}
                      </HeadCell>
                      <HeadCell detail>
                        {t("fund_statement.collection.bkash")}
                      </HeadCell>
                      <HeadCell>
                        {t("fund_statement.collection.total")}
                      </HeadCell>
                    </tr>
                  </thead>
                  <tbody>
                    {collection.collectors.map((collector) => (
                      <Row
                        key={collector.key}
                        muted={collector.key === "online"}
                        label={
                          collector.key === "online"
                            ? t("fund_statement.collection.online")
                            : collector.name
                        }
                        detailCells={2}
                        detail={
                          <>
                            {t("fund_statement.collection.cash")}{" "}
                            <Money amount={collector.cash} /> ·{" "}
                            {t("fund_statement.collection.bkash")}{" "}
                            <Money amount={collector.bkash} />
                          </>
                        }
                        cells={[
                          <Money key="cash" amount={collector.cash} />,
                          <Money key="bkash" amount={collector.bkash} />,
                          <Money
                            key="total"
                            amount={collector.total}
                            className="font-medium text-foreground"
                          />,
                        ]}
                      />
                    ))}
                    {collection.other > 0 && (
                      <Row
                        muted
                        label={t("fund_statement.collection.other")}
                        detailCells={2}
                        cells={[
                          null,
                          null,
                          <Money
                            key="total"
                            amount={collection.other}
                            className="font-medium text-foreground"
                          />,
                        ]}
                      />
                    )}
                    <Row
                      strong
                      label={t("fund_statement.collection.total")}
                      detailCells={2}
                      cells={[
                        null,
                        null,
                        <Money
                          key="total"
                          amount={collection.collectorTotal + collection.other}
                        />,
                      ]}
                    />
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {!empty && !collection.balanced && (
        <p
          role="alert"
          className="theme-tone-danger mt-3 flex items-start gap-1.5 text-sm"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {t("fund_statement.collection.unbalanced", {
            amount: formatMoney(
              collection.fundTotal -
                collection.collectorTotal -
                collection.other,
              2,
            ),
          })}
        </p>
      )}
    </Card>
  );
};

export default FundStatementCollection;
