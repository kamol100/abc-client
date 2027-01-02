"use client";

import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { toNumber } from "@/lib/helper/helper";
import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, Wallet } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { type StatChip, useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";
import { usePermissions, useProfile } from "@/context/app-provider";
import { PaymentColumns } from "@/components/payments/payment-column";
import { PaymentRow } from "@/components/payments/payment-type";
import PaymentFilterSchema, { paymentListParams } from "@/components/payments/payment-filter-schema";
import { paymentPrintReport } from "@/components/payments/payment-print";

type PaymentListPayload = {
    data: PaymentRow[];
    pagination: Pagination;
    // amount: money collected. wallet_paid_amount: bills settled from client wallets
    // (that money was collected earlier, as an advance payment).
    reports?: { amount?: number | string; wallet_paid_amount?: number | string } | null;
};
type PaymentApiResponse = ApiResponse<PaymentListPayload>;

type PaymentTableProps = {
    toolbarTitleKey?: string;
    filterValue?: string;
    tableToolBar?: boolean;
    /** Details view: show this many rows; the rest of the page scrolls inside the table. */
    maxVisibleRows?: number;
    /** Details view: false holds the request back (the list is far down the page); it shows as loading. */
    enabled?: boolean;
};

const PaymentTable: FC<PaymentTableProps> = ({
    toolbarTitleKey = "payment.title_plural",
    filterValue,
    tableToolBar = true,
    maxVisibleRows,
    enabled = true,
}) => {
    const [filter, setFilter] = useState<string | null>(filterValue ?? null);
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const canViewAllPayments = hasPermission("payments.view.all");
    const params = useMemo(
        () => paymentListParams(filter, canViewAllPayments, profile.staff?.id),
        [canViewAllPayments, filter, profile.staff?.id],
    );

    const { data, isLoading: queryLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaymentApiResponse>({
            queryKey: ["payments"],
            url: "payments",
            params,
            enabled,
        });
    // Held back: the same look as loading, so nothing changes size when the request starts.
    const isLoading = queryLoading || !enabled;

    const payments = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const totalPaid = data?.data?.reports?.amount;
    const walletPaid = data?.data?.reports?.wallet_paid_amount;
    const { t } = useTranslation();
    const { isMobile } = useSidebar();
    const printReport = useMemo(
        () => paymentPrintReport({ canViewAllPayments, ownStaffId: profile.staff?.id }),
        [canViewAllPayments, profile.staff?.id],
    );

    // Both always rendered, so the toolbar does not move when the totals arrive.
    const chips: StatChip[] = [
        { key: "total-paid", label: "payment.total_paid", icon: Banknote, amount: toNumber(totalPaid) },
        { key: "wallet-paid", label: "payment.paid_from_wallet", icon: Wallet, amount: toNumber(walletPaid) },
    ];

    // One toolbar row, as on the invoice list.
    const { title: toolbarTitle, density } = useStatChipsToolbar({
        title: t(toolbarTitleKey),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${totalPaid}|${walletPaid}`,
    });

    const toolbar: DataTableToolbarConfig | false = tableToolBar ? {
        title: toolbarTitle,
        center: [
            { key: "totals", node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} /> },
        ],
        page: "payments",
        features: {
            columns: true,
            print: printReport,
            filter: { filter: PaymentFilterSchema(canViewAllPayments, !profile?.reseller) },
        },
    } : false;

    return (
        <div className="space-y-4">
            {/* Without the toolbar (client view), the total sits above the table. */}
            {!tableToolBar && <StatChips items={chips} isLoading={isLoading} />}

            <DataTable
                error={listError}
                maxVisibleRows={maxVisibleRows}
                data={payments}
                setFilter={setFilter}
                toolbar={toolbar}
                // Without the toolbar (client view tab) the row actions still follow the payments list's setting.
                rowActionsPage="payments"
                columns={PaymentColumns}
                pagination={pagination}
                setCurrentPage={setCurrentPage}
                isLoading={isLoading}
                isFetching={isFetching}
                queryKey="payments"
            />
        </div>
    );
};

export default PaymentTable;
