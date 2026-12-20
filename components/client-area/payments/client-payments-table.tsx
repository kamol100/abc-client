"use client";

import { FC, Suspense, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, Wallet } from "lucide-react";
import useApiQuery from "@/hooks/use-api-query";
import { toNumber } from "@/lib/helper/helper";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";
import BkashPaymentResultNotice from "@/components/bkash-payment/bkash-payment-result-notice";
import { useClientInvoicePayment } from "@/components/client-area/use-client-invoice-payment";
import { ClientAdvancePaymentForm } from "@/components/client-area/payments/client-advance-payment-form";
import { useClientPaymentColumns } from "@/components/client-area/payments/client-payment-columns";
import ClientPaymentFilterSchema from "@/components/client-area/payments/client-payment-filter-schema";
import type { ClientPaymentListApiResponse } from "@/components/client-area/payments/client-payment-type";

const ClientPaymentsTable: FC = () => {
  const { t } = useTranslation();
  const columns = useClientPaymentColumns();
  const [filterValue, setFilter] = useState<string | null>(null);
  const { payment, isLoading: isBalanceLoading } = useClientInvoicePayment();

  const params = useMemo(() => {
    if (!filterValue) return undefined;
    return Object.fromEntries(
      new URLSearchParams(filterValue),
    ) as Record<string, string>;
  }, [filterValue]);

  const toolbarOptions = useMemo(
    () => ({ filter: ClientPaymentFilterSchema() }),
    [],
  );

  const { data, isLoading, isFetching, setCurrentPage, error: listError } =
    useApiQuery<ClientPaymentListApiResponse>({
      queryKey: ["client-payments"],
      url: "client-payments",
      params,
    });

  const payments = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const totalPaid = data?.data?.reports?.amount;

  const { isMobile } = useSidebar();
  const balance = payment?.wallet_balance ?? 0;
  const chips: StatChip[] = [
    { key: "balance", label: "wallet.my_balance", icon: Wallet, tone: "text-primary", amount: toNumber(balance), loading: isBalanceLoading },
    { key: "total-paid", label: "payment.total_paid", icon: Banknote, tone: "text-primary", amount: toNumber(totalPaid), loading: isLoading },
  ];

  // One toolbar row, as on the invoice list.
  const { title: toolbarTitle, density } = useStatChipsToolbar({
    title: t("payment.title_plural"),
    total: pagination?.total,
    isMobile,
    fitKey: `${isLoading}|${isBalanceLoading}|${balance}|${totalPaid}`,
  });

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    page: null,  // Not a company list page: inline filter, no ⚙.
    center: [
      { key: "totals", node: <StatChips items={chips} layout="toolbar" density={density} /> },
    ],
    features: {
      columns: true,
      filter: toolbarOptions,
      add: <ClientAdvancePaymentForm />,
    },
  };

  return (
    <div className="space-y-4">
      <Suspense fallback={null}>
        <BkashPaymentResultNotice />
      </Suspense>
      <DataTable
        error={listError}
        data={payments}
        columns={columns}
        toolbar={toolbar}
        pagination={pagination}
        setCurrentPage={setCurrentPage}
        isLoading={isLoading || isFetching}
        isFetching={isFetching}
        setFilter={setFilter}
        queryKey="client-payments"
      />
    </div>
  );
};

export default ClientPaymentsTable;
