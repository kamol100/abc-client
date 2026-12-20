"use client";

import { useDashboardData } from "@/components/dashboard/use-dashboard-data";
import { cn } from "@/lib/utils";
import { DASHBOARD_CARD_ACCENTS } from "@/components/dashboard/dashboard-constants";
import DashboardClientSummaryCard from "@/components/dashboard/items/DashboardClientSummaryCard";
import DashboardResellerSummaryCard from "@/components/dashboard/items/DashboardResellerSummaryCard";
import DashboardInvoiceSummaryCard from "@/components/dashboard/items/DashboardInvoiceSummaryCard";
import DashboardInvoicePaidSummaryCard from "@/components/dashboard/items/DashboardInvoicePaidSummaryCard";
import DashboardStaffInvoiceCollectionCard from "@/components/dashboard/items/DashboardStaffInvoiceCollectionCard";
import DashboardResellerCollectionCard from "@/components/dashboard/items/DashboardResellerCollectionCard";
import DashboardExpenseSummaryCard from "@/components/dashboard/items/DashboardExpenseSummaryCard";
import DashboardFundSummaryCard from "@/components/dashboard/items/DashboardFundSummaryCard";
import DashboardSupportTicketCard from "@/components/dashboard/items/DashboardSupportTicketCard";
import DashboardTopDueInvoicesTable from "@/components/dashboard/items/DashboardTopDueInvoicesTable";
import DashboardZoneDueSummaryTable from "@/components/dashboard/items/DashboardZoneDueSummaryTable";
import DashboardRevenueChart from "@/components/dashboard/items/DashboardRevenueChart";
import DashboardProductStockCard from "@/components/dashboard/items/DashboardProductStockCard";
import DashboardDeviceSummaryCard from "@/components/dashboard/items/DashboardDeviceSummaryCard";
import SubscriptionBanner from "@/components/subscription/subscription-banner";
import { NoticeBoardCard } from "@/components/notices/notice-board-card";

export default function DashboardOverview() {
  const {
    canSee,
    clientCount,
    isClientLoading,
    isClientFetching,
    isClientError,

    resellerCount,
    isResellerLoading,
    isResellerFetching,
    isResellerError,

    invoiceSummary,
    isInvoiceSummaryLoading,
    isInvoiceSummaryFetching,
    isInvoiceSummaryError,

    invoicePaidSummary,
    isInvoicePaidSummaryLoading,
    isInvoicePaidSummaryFetching,
    isInvoicePaidSummaryError,

    showStaffCollection,
    staffName,
    staffCollection,
    isStaffCollectionLoading,
    isStaffCollectionFetching,
    isStaffCollectionError,

    invoiceDueSummary,
    isInvoiceDueSummaryLoading,
    isInvoiceDueSummaryFetching,
    isInvoiceDueSummaryError,

    deviceSummary,
    isDeviceSummaryLoading,
    isDeviceSummaryError,

    resellerCollection,
    isResellerCollectionLoading,
    isResellerCollectionFetching,
    isResellerCollectionError,

    expenseSummary,
    isExpenseSummaryLoading,
    isExpenseSummaryFetching,
    isExpenseSummaryError,

    fundSummary,
    isFundSummaryLoading,
    isFundSummaryFetching,
    isFundSummaryError,

    ticketSummary,
    isTicketSummaryLoading,
    isTicketSummaryFetching,
    isTicketSummaryError,

    graph,
    yearFilter,
    setYearFilter,
    isGraphLoading,
    isGraphFetching,
    isGraphError,

    topDueInvoiceData,
    handleTopDueInvoiceFilter,
    isTopDueInvoiceLoading,
    isTopDueInvoiceFetching,
    isTopDueInvoiceError,

    zoneWiseTopDueInvoice,
    handleZoneWiseDueFilter,
    isZoneWiseTopDueInvoiceLoading,
    isZoneWiseTopDueInvoiceFetching,
    isZoneWiseTopDueInvoiceError,
  } = useDashboardData();

  const hasSummaryCards =
    canSee.client ||
    canSee.reseller ||
    canSee.invoice ||
    canSee.invoicePaid ||
    canSee.resellerCollection ||
    canSee.invoiceDues ||
    canSee.expense ||
    (canSee.fund && fundSummary.has_fund) ||
    canSee.ticket ||
    canSee.productStock ||
    showStaffCollection;

  return (
    <div className="space-y-4">
      <SubscriptionBanner />
      <NoticeBoardCard />
      {hasSummaryCards && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {canSee.client && (
            <DashboardClientSummaryCard
              data={clientCount}
              isLoading={isClientLoading}
              isRefreshing={isClientFetching}
              isError={isClientError}
            />
          )}

          {canSee.reseller && (
            <DashboardResellerSummaryCard
              data={resellerCount}
              isLoading={isResellerLoading}
              isRefreshing={isResellerFetching}
              isError={isResellerError}
            />
          )}

          {canSee.invoice && (
            <DashboardInvoiceSummaryCard
              data={invoiceSummary}
              isLoading={isInvoiceSummaryLoading}
              isRefreshing={isInvoiceSummaryFetching}
              isError={isInvoiceSummaryError}
            />
          )}

          {canSee.invoicePaid && (
            <DashboardInvoicePaidSummaryCard
              data={invoicePaidSummary}
              isLoading={isInvoicePaidSummaryLoading}
              isRefreshing={isInvoicePaidSummaryFetching}
              isError={isInvoicePaidSummaryError}
            />
          )}

          {showStaffCollection && (
            <DashboardStaffInvoiceCollectionCard
              staffName={staffName}
              data={staffCollection}
              isLoading={isStaffCollectionLoading}
              isRefreshing={isStaffCollectionFetching}
              isError={isStaffCollectionError}
            />
          )}

          {canSee.resellerCollection && (
            <DashboardResellerCollectionCard
              data={resellerCollection}
              isLoading={isResellerCollectionLoading}
              isRefreshing={isResellerCollectionFetching}
              isError={isResellerCollectionError}
            />
          )}

          {canSee.invoiceDues && (
            <DashboardInvoiceSummaryCard
              data={invoiceDueSummary}
              isLoading={isInvoiceDueSummaryLoading}
              isRefreshing={isInvoiceDueSummaryFetching}
              isError={isInvoiceDueSummaryError}
              titleKey="dashboard.cards.invoices_due"
              due
              accent={DASHBOARD_CARD_ACCENTS.invoiceDues}
            />
          )}

          {canSee.expense && (
            <DashboardExpenseSummaryCard
              data={expenseSummary}
              isLoading={isExpenseSummaryLoading}
              isRefreshing={isExpenseSummaryFetching}
              isError={isExpenseSummaryError}
            />
          )}

          {/* Left out once the API says this user holds no money of their own (no fund, no bKash share). */}
          {canSee.fund && fundSummary.has_fund && (
            <DashboardFundSummaryCard
              data={fundSummary}
              isLoading={isFundSummaryLoading}
              isRefreshing={isFundSummaryFetching}
              isError={isFundSummaryError}
            />
          )}

          {canSee.ticket && (
            <DashboardSupportTicketCard
              data={ticketSummary}
              isLoading={isTicketSummaryLoading}
              isRefreshing={isTicketSummaryFetching}
              isError={isTicketSummaryError}
            />
          )}

          {canSee.productStock && <DashboardProductStockCard />}
        </div>
      )}

      {canSee.devices && (
        <DashboardDeviceSummaryCard data={deviceSummary} isLoading={isDeviceSummaryLoading} isError={isDeviceSummaryError} />
      )}

      {(canSee.topDueInvoices || canSee.zoneDue) && (
        <div
          className={cn(
            "grid grid-cols-1 gap-3",
            canSee.topDueInvoices && canSee.zoneDue && "xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
          )}
        >
          {canSee.topDueInvoices && (
            <DashboardTopDueInvoicesTable
              invoices={topDueInvoiceData.top_due_invoices}
              totalAmount={topDueInvoiceData.total_amount}
              isLoading={isTopDueInvoiceLoading}
              isFetching={isTopDueInvoiceFetching}
              isError={isTopDueInvoiceError}
              setFilter={handleTopDueInvoiceFilter}
            />
          )}
          {canSee.zoneDue && (
            <DashboardZoneDueSummaryTable
              dueItems={zoneWiseTopDueInvoice.zone_wise_due}
              totalAmount={zoneWiseTopDueInvoice.total_amount}
              isLoading={isZoneWiseTopDueInvoiceLoading}
              isFetching={isZoneWiseTopDueInvoiceFetching}
              isError={isZoneWiseTopDueInvoiceError}
              setFilter={handleZoneWiseDueFilter}
            />
          )}
        </div>
      )}

      {canSee.invoiceExpenseGraph && (
        <DashboardRevenueChart
          graph={graph}
          yearFilter={yearFilter}
          setYearFilter={setYearFilter}
          isLoading={isGraphLoading}
          isFetching={isGraphFetching}
          isError={isGraphError}
        />
      )}
    </div>
  );
}
