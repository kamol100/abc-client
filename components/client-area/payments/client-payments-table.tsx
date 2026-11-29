"use client";

import { FC, ReactNode, Suspense, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, Wallet, type LucideIcon } from "lucide-react";
import useApiQuery from "@/hooks/use-api-query";
import { toNumber } from "@/lib/helper/helper";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { Skeleton } from "@/components/ui/skeleton";
import DisplayMoney from "@/components/display-money";
import BkashPaymentResultNotice from "@/components/bkash-payment/bkash-payment-result-notice";
import { useClientInvoicePayment } from "@/components/client-area/use-client-invoice-payment";
import { ClientAdvancePaymentForm } from "@/components/client-area/payments/client-advance-payment-form";
import { useClientPaymentColumns } from "@/components/client-area/payments/client-payment-columns";
import ClientPaymentFilterSchema from "@/components/client-area/payments/client-payment-filter-schema";
import type { ClientPaymentListApiResponse } from "@/components/client-area/payments/client-payment-type";

/** Toolbar chip, the same style as the balance chip on the staff my-wallet page. */
const AmountChip: FC<{ icon: LucideIcon; label: string; isLoading: boolean; children: ReactNode }> = ({
  icon: Icon,
  label,
  isLoading,
  children,
}) => (
  <div className="flex h-9 items-center gap-2 whitespace-nowrap rounded-[var(--radius)] border border-border bg-background px-2.5">
    <span className="flex items-center gap-2 text-xs text-muted-foreground">
      <Icon className="size-4 shrink-0" aria-hidden />
      {label}
    </span>
    <span className="flex h-5 min-w-16 items-center justify-end">
      {isLoading ? <Skeleton className="h-4 w-16" /> : children}
    </span>
  </div>
);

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

  const { data, isLoading, isFetching, setCurrentPage } =
    useApiQuery<ClientPaymentListApiResponse>({
      queryKey: ["client-payments"],
      url: "client-payments",
      params,
    });

  const payments = data?.data?.data ?? [];
  const pagination = data?.data?.pagination;
  const totalPaid = data?.data?.reports?.amount;

  const toolbarTitle = pagination?.total
    ? `${t("payment.title_plural")} (${pagination.total})`
    : t("payment.title_plural");

  const amountClassName = "text-sm font-semibold text-primary tabular-nums";

  const toolbar: DataTableToolbarConfig = {
    title: toolbarTitle,
    page: null,  // Not a company list page: inline filter, no ⚙.
    center: [
      {
        key: "balance",
        node: (
          <AmountChip icon={Wallet} label={t("wallet.my_balance")} isLoading={isBalanceLoading}>
            <DisplayMoney
              amount={payment?.wallet_balance ?? 0}
              animate
              formatCurrency
              className={amountClassName}
            />
          </AmountChip>
        ),
      },
      {
        key: "total-paid",
        node: (
          <AmountChip icon={Banknote} label={t("payment.total_paid")} isLoading={isLoading}>
            <DisplayMoney
              amount={toNumber(totalPaid)}
              animate
              formatCurrency
              className={amountClassName}
            />
          </AmountChip>
        ),
      },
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
