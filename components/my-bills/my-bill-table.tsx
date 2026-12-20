"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleCheck, CircleDollarSign, CreditCard, TriangleAlert, Wallet } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { myBillColumns } from "@/components/my-bills/my-bill-columns";
import { MyBillFilterSchema, type MyBillRow, type MyBillTotals } from "@/components/my-bills/my-bill-type";
import StatChips, { useStatChipsToolbar, type StatChip } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

type MyBillListResponse = ApiResponse<{
    data: MyBillRow[];
    pagination: Pagination;
    totals?: MyBillTotals | null;
}>;

const CHIPS: { key: keyof MyBillTotals; icon: StatChip["icon"]; tone?: string }[] = [
    { key: "billed", icon: CircleDollarSign },
    { key: "paid", icon: CircleCheck, tone: "theme-tone-success" },
    { key: "due", icon: TriangleAlert, tone: "theme-tone-danger" },
    { key: "subscription", icon: CreditCard },
    { key: "wallet_recharge", icon: Wallet },
];

/**
 * "My bills": everything another account billed the signed-in one. A company sees what ISPTIK
 * billed it (subscription, wallet recharges); a reseller sees its company's bills and ISPTIK's.
 * Read only, apart from paying a bill and recording a paid one as an expense.
 */
const MyBillTable: FC = () => {
    const { t } = useTranslation();
    const { isMobile } = useSidebar();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue],
    );
    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<MyBillListResponse>({
        queryKey: ["my-bills"],
        url: "my-bills",
        params,
    });

    const pagination = data?.data?.pagination;
    const totals = data?.data?.totals;
    const chips: StatChip[] = CHIPS.map(({ key, icon, tone }) => ({
        key,
        label: `my_bill.totals.${key}`,
        icon,
        tone,
        amount: totals?.[key] ?? 0,
    }));

    const { title, density } = useStatChipsToolbar({
        title: t("my_bill.title"),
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
        features: { filter: { filter: MyBillFilterSchema } },
    };

    return (
        <DataTable
            error={listError}
            data={data?.data?.data ?? []}
            setFilter={setFilter}
            columns={myBillColumns}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            toolbar={toolbar}
            emptyMessage="my_bill.empty"
        />
    );
};

export default MyBillTable;
