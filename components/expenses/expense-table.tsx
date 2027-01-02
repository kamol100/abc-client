"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import ExpenseFilterSchema from "@/components/expenses/expense-filter-schema";
import ExpenseForm from "@/components/expenses/expense-form";
import { ExpenseColumns } from "@/components/expenses/expense-column";
import ExpenseReports from "@/components/expenses/expense-reports";
import { EXPENSE_PRINT_REPORT } from "@/components/expenses/expense-print";
import { ExpenseListApiResponse } from "@/components/expenses/expense-type";
import useApiQuery from "@/hooks/use-api-query";
import { useStatChipsToolbar } from "@/components/stat-chips";
import { useSidebar } from "@/components/ui/sidebar";

type ExpenseTableProps = {
    toolbarTitleKey?: string;
    showCreateAction?: boolean;
};

const ExpenseTable: FC<ExpenseTableProps> = ({
    toolbarTitleKey = "expense.title_plural",
    showCreateAction = true,
}) => {
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () =>
            filterValue
                ? Object.fromEntries(new URLSearchParams(filterValue))
                : undefined,
        [filterValue],
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<ExpenseListApiResponse>({
            queryKey: ["expenses"],
            url: "expenses",
            params,
        });

    const expenses = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const reports = data?.data?.reports;
    const { t } = useTranslation();

    const toolbarOptions = {
        filter: ExpenseFilterSchema(),
        filter_row: 2,
    };

    const { isMobile } = useSidebar();
    // One toolbar row, as on the invoice list.
    const { title: toolbarTitle, density } = useStatChipsToolbar({
        title: t(toolbarTitleKey),
        total: pagination?.total,
        isMobile,
        fitKey: `${isLoading}|${reports?.total_amount}|${reports?.pending_amount}`,
    });

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        center: [{ key: "totals", node: <ExpenseReports reports={reports} isLoading={isLoading} density={density} /> }],
        page: "expenses",
        features: {
            columns: true,
            print: EXPENSE_PRINT_REPORT,
            filter: toolbarOptions,
            add: showCreateAction ? ExpenseForm : undefined,
        },
    };

    return (
        <div className="space-y-4 pl-0.5">
            <DataTable
                error={listError}
                data={expenses}
                setFilter={setFilter}
                columns={ExpenseColumns}
                toolbar={toolbar}
                pagination={pagination}
                setCurrentPage={setCurrentPage}
                isLoading={isLoading || isFetching}
                isFetching={isFetching}
                queryKey="expenses"
            />
        </div>
    );
};

export default ExpenseTable;
