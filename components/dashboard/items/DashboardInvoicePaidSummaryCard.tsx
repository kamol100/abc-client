"use client";

import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";
import DashboardPeriodRows from "@/components/dashboard/items/DashboardPeriodRows";
import DisplayCount from "@/components/display-count";
import { DASHBOARD_CARD_ACCENTS, type DashboardCardAccent } from "@/components/dashboard/dashboard-constants";
import { DashboardStatCard } from "@/components/dashboard/items/DashboardAccentCard";
import type { DashboardInvoicePaidSummary, DashboardStaffCollectionPeriod } from "@/components/dashboard/dashboard-type";
import { Skeleton } from "@/components/ui/skeleton";
import { toNumber } from "@/lib/helper/helper";

// Loaded when an amount is first clicked. The placeholder holds the list's room while it loads.
const DashboardInvoicePaidDetails = dynamic(
  () => import("@/components/dashboard/items/DashboardCardDetails").then((module) => module.DashboardInvoicePaidDetails),
  { ssr: false, loading: () => <Skeleton className="h-96 w-full" /> },
);

type Props = {
  data: DashboardInvoicePaidSummary;
  isLoading: boolean;
  isRefreshing: boolean;
  isError: boolean;
  accent?: DashboardCardAccent;
};

const METRICS: Array<{ labelKey: string; key: keyof DashboardInvoicePaidSummary; period: DashboardStaffCollectionPeriod }> = [
  { labelKey: "dashboard.metrics.today", key: "today_paid_amount", period: "today" },
  { labelKey: "dashboard.metrics.this_month", key: "this_month_paid_amount", period: "this_month" },
  { labelKey: "dashboard.metrics.last_month", key: "last_month_paid_amount", period: "last_month" },
];

export default function DashboardInvoicePaidSummaryCard({
  data,
  isLoading,
  isRefreshing,
  isError,
  accent = DASHBOARD_CARD_ACCENTS.invoicePaid,
}: Props) {
  const { t } = useTranslation();

  return (
    <DashboardStatCard
      accent={accent}
      label={t("dashboard.cards.invoice_paid")}
      value={<DisplayCount amount={data.total_paid_amount} translation={false} formatCurrency />}
      isLoading={isLoading || isRefreshing}
      isError={isError}
      skeletonRows={METRICS.length}
    >
      <DashboardPeriodRows
        metrics={METRICS.map(({ labelKey, key, period }) => ({ labelKey, period, amount: toNumber(data[key] as string) }))}
        viewLabelKey="dashboard.card_details.view"
        titleKey="dashboard.card_details.invoice_paid_title"
        renderDetails={(period) => <DashboardInvoicePaidDetails period={period} />}
      />
    </DashboardStatCard>
  );
}
