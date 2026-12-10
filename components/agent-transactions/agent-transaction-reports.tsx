"use client";

import { FC } from "react";
import { Wallet } from "lucide-react";
import StatChips, { type StatChipsDensity } from "@/components/stat-chips";
import { toNumber } from "@/lib/helper/helper";

export type AgentTransactionReportsData = {
    /** Sum of the whole filtered list, in taka. */
    total_amount?: number | string | null;
};

type Props = {
    reports?: AgentTransactionReportsData | null;
    isLoading?: boolean;
    /** Table toolbar: sized by the toolbar fit (see `useStatChipsToolbar`). */
    density?: StatChipsDensity;
};

/** Agent transaction total as a chip (see `StatChips`), for the table toolbar's center. */
const AgentTransactionReports: FC<Props> = ({ reports, isLoading = false, density = "grid" }) => (
    <StatChips
        items={[
            {
                key: "total",
                label: "agent_transaction.reports.total",
                icon: Wallet,
                amount: toNumber(reports?.total_amount),
            },
        ]}
        isLoading={isLoading}
        layout="toolbar"
        density={density}
    />
);

export default AgentTransactionReports;
