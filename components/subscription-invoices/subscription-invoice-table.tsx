"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, CircleCheck, CircleDollarSign, Clock, CreditCard, Smartphone, TriangleAlert, Wallet } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import StatChips, { useStatChipsToolbar, type StatChip } from "@/components/stat-chips";
import { subscriptionInvoiceColumns } from "@/components/subscription-invoices/subscription-invoice-columns";
import {
    SubscriptionInvoiceFilterSchema,
    type SubscriptionInvoiceRow,
    type SubscriptionInvoiceTotals,
} from "@/components/subscription-invoices/subscription-invoice-type";
import { useSidebar } from "@/components/ui/sidebar";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

type ListResponse = ApiResponse<{
    data: SubscriptionInvoiceRow[];
    pagination: Pagination;
    totals?: SubscriptionInvoiceTotals | null;
}>;

const CHIPS: { key: keyof SubscriptionInvoiceTotals; icon: StatChip["icon"]; tone?: string; format?: StatChip["format"] }[] = [
    { key: "billed", icon: CircleDollarSign },
    { key: "received", icon: CircleCheck, tone: "theme-tone-success" },
    { key: "bkash", icon: Smartphone },
    { key: "paystation", icon: CreditCard },
    { key: "cash", icon: Banknote },
    { key: "wallet", icon: Wallet },
    { key: "owed", icon: Clock, tone: "theme-tone-warning" },
    { key: "overdue", icon: TriangleAlert, tone: "theme-tone-danger", format: "count" },
];

/**
 * The platform's subscription invoices: what every company and reseller was billed and has paid.
 * The chips total everything the filters match, whatever the status.
 */
const SubscriptionInvoiceTable: FC = () => {
    const { t } = useTranslation();
    const { isMobile } = useSidebar();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue],
    );
    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<ListResponse>({
        queryKey: ["company-subscriptions", "invoices"],
        url: "company-subscriptions/invoices",
        params,
    });

    const pagination = data?.data?.pagination;
    const totals = data?.data?.totals;
    const chips: StatChip[] = CHIPS.map(({ key, icon, tone, format }) => ({
        key,
        label: `subscription_invoice.totals.${key}`,
        icon,
        tone,
        format,
        amount: totals?.[key] ?? 0,
    }));

    const { title, density } = useStatChipsToolbar({
        title: t("subscription_invoice.title"),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${JSON.stringify(totals)}`,
    });

    const toolbar: DataTableToolbarConfig = {
        title,
        center: [{
            key: "totals",
            node: <StatChips items={chips} isLoading={isLoading} layout="toolbar" density={density} />,
            inFilterRow: false,
        }],
        page: null,
        features: { filter: { filter: SubscriptionInvoiceFilterSchema } },
    };

    return (
        <DataTable
            error={listError}
            data={data?.data?.data ?? []}
            setFilter={setFilter}
            columns={subscriptionInvoiceColumns}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            toolbar={toolbar}
            emptyMessage="subscription_invoice.empty"
        />
    );
};

export default SubscriptionInvoiceTable;
