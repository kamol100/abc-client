"use client";

import { FC } from "react";
import { Clock, Receipt } from "lucide-react";
import StatChips, { type StatChipsDensity } from "@/components/stat-chips";
import { toNumber } from "@/lib/helper/helper";
import { ExpenseReports as ExpenseReportsType } from "@/components/expenses/expense-type";

type Props = {
    reports?: ExpenseReportsType | null;
    isLoading?: boolean;
    /** Table toolbar: sized by the toolbar fit (see `useStatChipsToolbar`). */
    density?: StatChipsDensity;
};

/** Expense totals as chips (see `StatChips`), for the table toolbar's center. */
const ExpenseReports: FC<Props> = ({ reports, isLoading = false, density = "grid" }) => (
    <StatChips
        items={[
            { key: "total", label: "expense.reports.total", icon: Receipt, amount: toNumber(reports?.total_amount) },
            { key: "pending", label: "expense.reports.pending", icon: Clock, amount: toNumber(reports?.pending_amount) },
        ]}
        isLoading={isLoading}
        layout="toolbar"
        density={density}
    />
);

export default ExpenseReports;
