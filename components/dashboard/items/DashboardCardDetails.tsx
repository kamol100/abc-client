"use client";

import {
  DashboardInvoiceDetailColumns,
  DashboardInvoiceDueDetailColumns,
  DashboardInvoicePaidDetailColumns,
  DashboardResellerCollectionDetailColumns,
} from "@/components/dashboard/dashboard-card-details-columns";
import {
  DashboardInvoiceDetailFilterSchema,
  DashboardResellerCollectionDetailFilterSchema,
} from "@/components/dashboard/dashboard-card-details-filter-schema";
import DashboardDetailsList from "@/components/dashboard/dashboard-details-list";
import DashboardStaffCollectionFilterSchema from "@/components/dashboard/dashboard-staff-collection-filter-schema";
import type { DashboardMonthPeriod, DashboardStaffCollectionPeriod } from "@/components/dashboard/dashboard-type";

const INVOICE_FILTERS = DashboardInvoiceDetailFilterSchema();
const PAID_FILTERS = DashboardStaffCollectionFilterSchema();
const RESELLER_FILTERS = DashboardResellerCollectionDetailFilterSchema();

/** The invoices behind a line of the invoice card, or of the invoice due card with `due` (unpaid and part paid, with what is left). */
export function DashboardInvoiceDetails({ period, due = false }: { period: DashboardMonthPeriod; due?: boolean }) {
  return (
    <DashboardDetailsList
      url={due ? "dashboard-invoice-due-details" : "dashboard-invoice-details"}
      queryKey={due ? "dashboard-invoice-due-details" : "dashboard-invoice-details"}
      period={period}
      columns={due ? DashboardInvoiceDueDetailColumns : DashboardInvoiceDetailColumns}
      filterSchema={INVOICE_FILTERS}
      totalLabel={due ? "dashboard.card_details.total_due" : "dashboard.card_details.total_invoiced"}
    />
  );
}

/** Every staff's invoice collections behind a line of the invoice paid card. */
export function DashboardInvoicePaidDetails({ period }: { period: DashboardStaffCollectionPeriod }) {
  return (
    <DashboardDetailsList
      url="dashboard-invoice-paid-details"
      queryKey="dashboard-invoice-paid-details"
      period={period}
      columns={DashboardInvoicePaidDetailColumns}
      filterSchema={PAID_FILTERS}
      totalLabel="dashboard.staff_collection.total"
    />
  );
}

/** The reseller wallet recharges behind a line of the reseller collection card. */
export function DashboardResellerCollectionDetails({ period }: { period: DashboardStaffCollectionPeriod }) {
  return (
    <DashboardDetailsList
      url="dashboard-reseller-collection-details"
      queryKey="dashboard-reseller-collection-details"
      period={period}
      columns={DashboardResellerCollectionDetailColumns}
      filterSchema={RESELLER_FILTERS}
      totalLabel="dashboard.staff_collection.total"
    />
  );
}
