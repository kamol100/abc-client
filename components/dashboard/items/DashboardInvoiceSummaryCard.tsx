"use client";

import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";
import DashboardPeriodRows from "@/components/dashboard/items/DashboardPeriodRows";
import DisplayCount from "@/components/display-count";
import { DASHBOARD_CARD_ACCENTS, type DashboardCardAccent } from "@/components/dashboard/dashboard-constants";
import { DashboardStatCard } from "@/components/dashboard/items/DashboardAccentCard";
import type { DashboardInvoiceSummary, DashboardMonthPeriod } from "@/components/dashboard/dashboard-type";
import { Skeleton } from "@/components/ui/skeleton";
import { toNumber } from "@/lib/helper/helper";

// Loaded when an amount is first clicked. The placeholder holds the list's room while it loads.
const DashboardInvoiceDetails = dynamic(
  () => import("@/components/dashboard/items/DashboardCardDetails").then((module) => module.DashboardInvoiceDetails),
  { ssr: false, loading: () => <Skeleton className="h-96 w-full" /> },
);

type Props = {
  data: DashboardInvoiceSummary;
  isLoading: boolean;
  isRefreshing: boolean;
  isError: boolean;
  titleKey?: string;
  /** The invoice due card: its amounts open the due invoices only. */
  due?: boolean;
  accent?: DashboardCardAccent;
};

const METRICS: Array<{ labelKey: string; key: keyof DashboardInvoiceSummary; period: DashboardMonthPeriod }> = [
  { labelKey: "dashboard.metrics.this_month", key: "this_month_invoice_amount", period: "this_month" },
  { labelKey: "dashboard.metrics.last_month", key: "last_month_invoice_amount", period: "last_month" },
];

export default function DashboardInvoiceSummaryCard({
  data,
  isLoading,
  isRefreshing,
  isError,
  titleKey = "dashboard.cards.invoices",
  due = false,
  accent = DASHBOARD_CARD_ACCENTS.invoice,
}: Props) {
  const { t } = useTranslation();

  return (
    <DashboardStatCard
      accent={accent}
      label={t(titleKey)}
      value={<DisplayCount amount={data.total_invoice_amount} translation={false} formatCurrency />}
      isLoading={isLoading || isRefreshing}
      isError={isError}
      skeletonRows={METRICS.length}
    >
      <DashboardPeriodRows
        metrics={METRICS.map(({ labelKey, key, period }) => ({ labelKey, period, amount: toNumber(data[key] as string) }))}
        viewLabelKey="dashboard.card_details.view"
        titleKey={due ? "dashboard.card_details.invoice_due_title" : "dashboard.card_details.invoice_title"}
        renderDetails={(period) => <DashboardInvoiceDetails period={period} due={due} />}
      />
    </DashboardStatCard>
  );
}
