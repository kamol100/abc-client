"use client";

import { DashboardStaffCollectionColumns } from "@/components/dashboard/dashboard-staff-collection-columns";
import DashboardStaffCollectionFilterSchema from "@/components/dashboard/dashboard-staff-collection-filter-schema";
import DashboardDetailsList from "@/components/dashboard/dashboard-details-list";
import type { DashboardStaffCollectionPeriod } from "@/components/dashboard/dashboard-type";

const FILTERS = DashboardStaffCollectionFilterSchema();

/** The logged-in staff's collections of one period: the rows behind one line of the card. */
export default function DashboardStaffCollectionDetails({ period }: { period: DashboardStaffCollectionPeriod }) {
  return (
    <DashboardDetailsList
      url="dashboard-staff-invoice-collection-details"
      queryKey="dashboard-staff-invoice-collection-details"
      period={period}
      columns={DashboardStaffCollectionColumns}
      filterSchema={FILTERS}
      totalLabel="dashboard.staff_collection.total"
    />
  );
}
