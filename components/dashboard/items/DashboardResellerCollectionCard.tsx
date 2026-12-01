"use client";

import { useTranslation } from "react-i18next";
import DisplayCount from "@/components/display-count";
import { DashboardStatCard, DashboardStatRow } from "@/components/dashboard/items/DashboardAccentCard";
import { DASHBOARD_CARD_ACCENTS, type DashboardCardAccent } from "@/components/dashboard/dashboard-constants";
import type { DashboardResellerCollection } from "@/components/dashboard/dashboard-type";
import { toNumber } from "@/lib/helper/helper";

type Props = {
  data: DashboardResellerCollection;
  isLoading: boolean;
  isRefreshing: boolean;
  isError: boolean;
  accent?: DashboardCardAccent;
};

const METRICS: Array<{ labelKey: string; key: keyof DashboardResellerCollection }> = [
  { labelKey: "dashboard.metrics.today", key: "today_amount" },
  { labelKey: "dashboard.metrics.this_month", key: "this_month_amount" },
  { labelKey: "dashboard.metrics.last_month", key: "last_month_amount" },
];

/** Reseller wallet recharges (own bKash or by the company), the amount paid before commission. */
export default function DashboardResellerCollectionCard({
  data,
  isLoading,
  isRefreshing,
  isError,
  accent = DASHBOARD_CARD_ACCENTS.resellerCollection,
}: Props) {
  const { t } = useTranslation();

  return (
    <DashboardStatCard
      accent={accent}
      label={t("dashboard.cards.reseller_collection")}
      value={<DisplayCount amount={data.total_amount} translation={false} formatCurrency />}
      isLoading={isLoading || isRefreshing}
      isError={isError}
      skeletonRows={METRICS.length}
    >
      {METRICS.map(({ labelKey, key }) => (
        <DashboardStatRow
          key={key}
          label={t(labelKey)}
          value={<DisplayCount amount={toNumber(data[key] as string) ?? 0} translation={false} formatCurrency />}
        />
      ))}
    </DashboardStatCard>
  );
}
