"use client";

import { FC } from "react";
import { Banknote, Boxes } from "lucide-react";
import StatChips, { type StatChipsDensity } from "@/components/stat-chips";
import { toNumber } from "@/lib/helper/helper";
import { ProductReportSummary } from "@/components/products/product-reports-type";

type ProductReportsSummaryProps = {
    reports?: ProductReportSummary | null;
    isLoading?: boolean;
    className?: string;
    /** "toolbar": in a table toolbar's center, sized by `density` (see `useStatChipsToolbar`). */
    layout?: "block" | "toolbar";
    density?: StatChipsDensity;
};

/** Product quantity and total price as chips (see `StatChips`). */
const ProductReportsSummary: FC<ProductReportsSummaryProps> = ({
    reports,
    isLoading = false,
    className,
    layout = "block",
    density,
}) => (
    <StatChips
        items={[
            {
                key: "quantity",
                label: "product_reports.summary.quantity",
                icon: Boxes,
                amount: toNumber(reports?.quantity),
                format: "count",
            },
            {
                key: "total_price",
                label: "product_reports.summary.total_price",
                icon: Banknote,
                amount: toNumber(reports?.total_price),
            },
        ]}
        isLoading={isLoading}
        layout={layout}
        density={density}
        className={className}
    />
);

export default ProductReportsSummary;
