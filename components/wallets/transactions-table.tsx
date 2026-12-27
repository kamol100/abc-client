"use client";

import { FC, ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDownToLine, ArrowUpFromLine, MessageSquare, ReceiptText, Undo2, Wallet } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import MyButton from "@/components/my-button";
import { getTransactionsColumns } from "@/components/wallets/transactions-column";
import WalletTransactionFilterSchema from "@/components/wallets/wallet-transaction-filter-schema";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";
import { usePermissions } from "@/context/app-provider";
import {
  WalletTransactionReportsSchema,
  WalletTransactionRow,
  WalletTransactionRowSchema,
} from "@/components/wallets/wallet-type";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { useMyWallet } from "@/hooks/use-my-wallet";

interface TransactionsTableProps {
  walletId?: string | number;
  /**
   * The signed-in user's own wallet page: balance and totals chips in the toolbar,
   * and the note / type / method filter.
   */
  myWallet?: boolean;
  /** Toolbar add slot (always last, on the right), e.g. the bKash recharge button. */
  toolbarAdd?: ReactNode;
}

export const TransactionsTable: FC<TransactionsTableProps> = ({ walletId, myWallet = false, toolbarAdd }) => {
  const { t } = useTranslation();
  const { isMobile } = useSidebar();
  const { wallet, balance, smsBalance, isLoading: balanceLoading } = useMyWallet();
  const { hasPermission } = usePermissions();
  // Only a client wallet opened from the wallet list; never the user's own wallet.
  const canDelete = walletId != null && hasPermission("wallet-transactions.delete");
  const columns = useMemo(() => getTransactionsColumns(canDelete), [canDelete]);
  const [filterValue, setFilter] = useState<string | null>(null);
  const resolvedWalletId = walletId ?? wallet?.id;

  const params = useMemo(
    () =>
      filterValue
        ? Object.fromEntries(new URLSearchParams(filterValue))
        : undefined,
    [filterValue]
  );

  const { data, isLoading, isFetching, setCurrentPage, error: listError } =
    useApiQuery<PaginatedApiResponse<WalletTransactionRow>>({
      queryKey: ["wallet-transactions", resolvedWalletId],
      url: `wallets/${resolvedWalletId}/wallet-transactions`,
      params,
      enabled: !!resolvedWalletId,
    });

  const rows = useMemo(() => {
    const incoming = data?.data?.data ?? [];
    return incoming
      .map((item) => WalletTransactionRowSchema.safeParse(item))
      .filter((item) => item.success)
      .map((item) => item.data);
  }, [data]);

  const pagination = data?.data?.pagination;
  const reports = useMemo(() => {
    const parsed = WalletTransactionReportsSchema.safeParse(
      (data?.data as { reports?: unknown } | undefined)?.reports,
    );
    return parsed.success ? parsed.data : null;
  }, [data]);

  const chips: StatChip[] = [
    { key: "balance", label: "wallet.balance.label", icon: Wallet, tone: "text-primary", amount: balance, loading: balanceLoading },
    { key: "sms_balance", label: "wallet.sms_balance.label", icon: MessageSquare, tone: "text-primary", amount: smsBalance, loading: balanceLoading },
    { key: "deposit", label: "wallet.reports.deposit", icon: ArrowDownToLine, tone: "theme-tone-success", amount: reports?.deposit ?? 0 },
    { key: "refund", label: "wallet.reports.refund", icon: Undo2, amount: reports?.refund ?? 0 },
    { key: "deduction", label: "wallet.reports.deduction", icon: ArrowUpFromLine, tone: "theme-tone-danger", amount: reports?.deduction ?? 0 },
  ];

  // One toolbar row, as on the invoice list: the title becomes a count chip, then the chips get narrower.
  const { title: fitTitle, density } = useStatChipsToolbar({
    title: t("wallet.title_plural"),
    total: pagination?.total,
    isMobile,
    fitKey: `${isLoading}|${balance}|${smsBalance}|${reports?.deposit}|${reports?.refund}|${reports?.deduction}`,
  });

  const plainTitle = pagination?.total
    ? `${t("wallet.title_plural")} (${pagination.total})`
    : t("wallet.title_plural");

  const toolbar: DataTableToolbarConfig = myWallet
    ? {
      title: fitTitle,
      center: [{
        key: "totals",
        node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} />,
        // Inline filter: the open filter row takes the toolbar's place, chips included.
        // The "below" filter position keeps the chips visible while filtering.
        inFilterRow: false,
      }],
      // The recharge receipts and other bills behind these transactions.
      end: [{
        key: "my-bills",
        show: !hasPermission("company-subscriptions.access"),
        inFilterRow: false,
        node: (
          <MyButton url="/my-bills" size="icon" icon={false} tooltip={t("my_bill.all_bills")} aria-label={t("my_bill.all_bills")}>
            <ReceiptText aria-hidden />
          </MyButton>
        ),
      }],
      // ⚙ settings dialog with the filter position (inline / below), like the other list pages.
      page: "my_wallets",
      features: {
        columns: true,
        filter: { filter: WalletTransactionFilterSchema() },
        add: toolbarAdd,
      },
    }
    : {
      title: plainTitle,
      features: {
        columns: true,
        add: toolbarAdd,
      },
    };

  return (
    <DataTable
      error={listError}
      data={rows}
      setFilter={setFilter}
      columns={columns}
      toolbar={toolbar}
      // A client wallet's transactions (view dialog of the client wallets list) follow that list's row actions setting.
      rowActionsPage={myWallet ? undefined : "client_wallets"}
      pagination={pagination}
      setCurrentPage={setCurrentPage}
      isLoading={isLoading}
      isFetching={isFetching}
    />
  );
};
