"use client";

import { useTranslation } from "react-i18next";
import { DashboardStatCard } from "@/components/dashboard/items/DashboardAccentCard";
import DashboardPeriodRows from "@/components/dashboard/items/DashboardPeriodRows";
import DashboardStaffCollectionDetails from "@/components/dashboard/items/DashboardStaffCollectionDetails";
import { DASHBOARD_CARD_ACCENTS, type DashboardCardAccent } from "@/components/dashboard/dashboard-constants";
import type {
  DashboardStaffCollectionPeriod,
  DashboardStaffInvoiceCollection,
} from "@/components/dashboard/dashboard-type";

type Props = {
  staffName: string;
  data: DashboardStaffInvoiceCollection;
  isLoading: boolean;
  isRefreshing: boolean;
  isError: boolean;
  accent?: DashboardCardAccent;
};

const METRICS: Array<{
  labelKey: string;
  key: "today_amount" | "this_month_amount" | "last_month_amount";
  period: DashboardStaffCollectionPeriod;
}> = [
  { labelKey: "dashboard.metrics.today", key: "today_amount", period: "today" },
  { labelKey: "dashboard.metrics.this_month", key: "this_month_amount", period: "this_month" },
  { labelKey: "dashboard.metrics.last_month", key: "last_month_amount", period: "last_month" },
];

export default function DashboardStaffInvoiceCollectionCard({
  staffName,
  data,
  isLoading,
  isRefreshing,
  isError,
  accent = DASHBOARD_CARD_ACCENTS.staffCollection,
}: Props) {
  const { t } = useTranslation();

  return (
    <DashboardStatCard
      accent={accent}
      label={t("dashboard.cards.invoice_collection_by")}
      value={staffName}
      valueTitle={staffName}
      isLoading={isLoading || isRefreshing}
      isError={isError}
      skeletonRows={METRICS.length}
    >
      <DashboardPeriodRows
        metrics={METRICS.map(({ labelKey, key, period }) => ({ labelKey, period, amount: data[key] }))}
        viewLabelKey="dashboard.staff_collection.view"
        titleKey="dashboard.staff_collection.title"
        renderDetails={(period) => <DashboardStaffCollectionDetails period={period} />}
      />
    </DashboardStatCard>
  );
}
