"use client";

import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import DisplayCount from "@/components/display-count";
import { DashboardStatRow } from "@/components/dashboard/items/DashboardAccentCard";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";

export type DashboardPeriodMetric<Period extends string> = {
  labelKey: string;
  period: Period;
  amount: number;
};

type Props<Period extends string> = {
  metrics: DashboardPeriodMetric<Period>[];
  /** Aria label of an amount, with `{{period}}`. */
  viewLabelKey: string;
  /** Dialog title, with `{{period}}`. */
  titleKey: string;
  /** The list of one period, shown in the dialog. */
  renderDetails: (period: Period) => ReactNode;
};

/**
 * The period lines of a dashboard money card. An amount above zero is underlined and opens
 * the rows behind it in a dialog; zero stays plain text.
 */
export default function DashboardPeriodRows<Period extends string>({
  metrics,
  viewLabelKey,
  titleKey,
  renderDetails,
}: Props<Period>) {
  const { t } = useTranslation();
  // The period whose list is open. The last one stays in the title while the dialog closes.
  const [period, setPeriod] = useState<Period | null>(null);
  const [open, setOpen] = useState(false);
  const openMetric = metrics.find((metric) => metric.period === period);

  return (
    <>
      {metrics.map(({ labelKey, period: metricPeriod, amount }) => {
        const value = <DisplayCount amount={amount} translation={false} formatCurrency />;
        return (
          <DashboardStatRow
            key={metricPeriod}
            label={t(labelKey)}
            value={
              amount > 0 ? (
                // Same box as the plain amount, so the row keeps its height and width.
                <MyButton
                  variant="link"
                  icon={false}
                  // The amount is drawn in its own boxes, which an underline on the button does not reach.
                  className="h-auto p-0 text-xs font-medium tabular-nums [&_span]:underline [&_span]:underline-offset-2"
                  aria-label={t(viewLabelKey, { period: t(labelKey) })}
                  onClick={() => {
                    setPeriod(metricPeriod);
                    setOpen(true);
                  }}
                >
                  {value}
                </MyButton>
              ) : (
                value
              )
            }
          />
        );
      })}

      <MyDialog
        open={open}
        onOpenChange={setOpen}
        size="5xl"
        title={titleKey}
        titleValues={{ period: openMetric ? t(openMetric.labelKey) : "" }}
      >
        {period && <div key={period}>{renderDetails(period)}</div>}
      </MyDialog>
    </>
  );
}
