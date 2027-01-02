"use client";

import { forwardRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import type { PrintedColumn, PrintedReport } from "@/components/data-table/print/print-report-build";
import type { PrintAlign, PrintOrientation } from "@/components/data-table/print/print-report-types";

export type PrintCompany = {
  name: string;
  address: string | null;
  phone: string | null;
  logo: string | null;
};

type PrintReportPaperProps = {
  report: PrintedReport;
  /** Every money column of the config: label key by id, for the grand total line. */
  moneyLabels: Record<string, string>;
  title: string;
  period: string | null;
  company: PrintCompany;
  orientation: PrintOrientation;
  showTotals: boolean;
  showSignatures: boolean;
  /** The filter summary line, or null to leave it out. */
  filters: ReactNode;
  printedBy: string;
  printedAt: string;
};

const ALIGN: Record<PrintAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

function TotalRow({
  columns,
  sums,
  label,
}: {
  columns: PrintedColumn[];
  sums: Record<string, number>;
  label: string;
}) {
  const labelIndex = columns.findIndex((column) => !column.money);
  return (
    <tr className="bg-muted/60 font-semibold">
      {columns.map((column, index) => (
        <td key={column.id} className={cn("whitespace-nowrap border border-border px-1.5 py-1", ALIGN[column.align])}>
          {column.money ? formatMoney(sums[column.id] ?? 0) : index === labelIndex ? label : ""}
        </td>
      ))}
    </tr>
  );
}

/**
 * One report as it prints: company header, title and period, the filter summary, the rows
 * (one table per group), totals and the signature lines. On screen it is an A4 sheet; the
 * print CSS (globals.css, "List reports") picks the page size from `orientation` and adds
 * the page numbers.
 */
export const PrintReportPaper = forwardRef<HTMLDivElement, PrintReportPaperProps>(function PrintReportPaper(
  {
    report,
    moneyLabels,
    title,
    period,
    company,
    orientation,
    showTotals,
    showSignatures,
    filters,
    printedBy,
    printedAt,
  },
  ref,
) {
  const { t } = useTranslation();
  const grouped = report.groups.some((group) => group.label !== null);
  const printsMoney = report.columns.some((column) => column.money);
  const moneyIds = Object.keys(moneyLabels);
  const showGrandLine =
    showTotals && report.rowCount > 0 && moneyIds.length > 0 && (grouped || !printsMoney);

  return (
    <div
      ref={ref}
      className={cn(
        "print-paper-surface print-report-paper flex flex-col gap-3 p-[12mm] text-[11px] leading-snug",
        orientation === "landscape"
          ? "print-report-landscape w-[297mm] min-h-[210mm]"
          : "print-report-portrait w-[210mm] min-h-[297mm]",
      )}
    >
      <header className="flex items-center gap-3 border-b-2 border-foreground pb-3">
        {company.logo && (
          // A plain <img>: the print copies the page's DOM, and next/image would lazy-load it.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={company.logo} alt="" className="h-12 w-auto max-w-[30mm] object-contain" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold">{company.name}</p>
          {(company.address || company.phone) && (
            <p className="text-muted-foreground">
              {[company.address, company.phone].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-bold">{title}</p>
          {period && <p className="text-muted-foreground">{period}</p>}
        </div>
      </header>

      {filters}

      {report.rowCount === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("data_table.print.no_rows")}</p>
      ) : report.columns.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("data_table.print.no_columns")}</p>
      ) : (
        report.groups.map((group, groupIndex) => (
          <section key={group.label ?? groupIndex} className="flex flex-col gap-1">
            {group.label !== null && (
              <h3 className="pt-1 text-xs font-bold">
                {group.label}{" "}
                <span className="font-medium text-muted-foreground">
                  · {t("data_table.print.group_rows", { count: group.rows.length })}
                </span>
              </h3>
            )}
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-muted">
                  {report.columns.map((column) => (
                    <th
                      key={column.id}
                      scope="col"
                      className={cn("whitespace-nowrap border border-border px-1.5 py-1 font-semibold", ALIGN[column.align])}
                    >
                      {t(column.label)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {group.rows.map((cells, rowIndex) => (
                  <tr key={rowIndex} className="break-inside-avoid">
                    {cells.map((text, cellIndex) => {
                      const column = report.columns[cellIndex];
                      return (
                        <td
                          key={column.id}
                          className={cn(
                            "border border-border px-1.5 py-1 align-top",
                            ALIGN[column.align],
                            column.wrap ? "break-words" : "whitespace-nowrap",
                            column.money && "font-medium tabular-nums",
                          )}
                        >
                          {text}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              {showTotals && printsMoney && (
                <tfoot>
                  <TotalRow
                    columns={report.columns}
                    sums={group.sums}
                    label={t(grouped ? "data_table.print.subtotal" : "data_table.print.total")}
                  />
                </tfoot>
              )}
            </table>
          </section>
        ))
      )}

      {showGrandLine && (
        <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t-2 border-foreground pt-2 text-xs">
          <span>{t("data_table.print.row_count", { count: report.rowCount })}</span>
          {moneyIds.map((id) => (
            <span key={id} className="font-bold tabular-nums">
              {t("data_table.print.grand_total_of", { column: t(moneyLabels[id]) })}: {formatMoney(report.sums[id] ?? 0)}
            </span>
          ))}
        </div>
      )}

      <div className="flex-1" />

      {showSignatures && (
        <div className="grid grid-cols-3 gap-8 pt-10 break-inside-avoid">
          {(["prepared_by", "checked_by", "approved_by"] as const).map((key) => (
            <p key={key} className="border-t border-muted-foreground pt-1 text-center text-muted-foreground">
              {t(`data_table.print.${key}`)}
            </p>
          ))}
        </div>
      )}

      <footer className="flex justify-between gap-3 border-t border-border pt-1.5 text-[10px] text-muted-foreground">
        <span>{t("data_table.print.printed_by", { name: printedBy, time: printedAt })}</span>
      </footer>
    </div>
  );
});
