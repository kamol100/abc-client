import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
    ActivityLogSummaryCell,
    activityChangeSummary,
    getActivityLogColumns,
} from "@/components/activity-logs/activity-log-column";

vi.mock("@/components/activity-logs/activity-log-actions-cell", () => ({
    ActivityLogActionsCell: () => null,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) =>
            key === "activity_log.summary.show_more"
                ? "Show more"
                : key === "activity_log.summary.show_less"
                    ? "Show less"
                    : key,
    }),
}));

describe("activityChangeSummary", () => {
    // কাজের পরিবর্তনের ইতিহাস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «puts each changed field on one line as old to new»।
    it("Activity log summary: puts each changed field on one line as old to new", () => {
        expect(activityChangeSummary({
            old: { name: "Kamol", status: "Inactive", updated_at: "1-Jan-26 10:00 am" },
            attributes: { name: "Kamol Hasan", status: "Active", updated_at: "2-Jan-26 11:00 am" },
        })).toBe("Name: Kamol → Kamol Hasan, Status: Inactive → Active");
    });

    // কাজের পরিবর্তনের ইতিহাস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «lists created fields without an old value»।
    it("Activity log summary: lists created fields without an old value", () => {
        expect(activityChangeSummary({
            attributes: { phone: "01700000000" },
        })).toBe("Phone: 01700000000");
    });

    // কাজের পরিবর্তনের ইতিহাস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «returns an empty summary when nothing changed»।
    it("Activity log summary: returns an empty summary when nothing changed", () => {
        expect(activityChangeSummary()).toBe("");
        expect(activityChangeSummary({
            old: { name: "Kamol" },
            attributes: { name: "Kamol" },
        })).toBe("");
    });
});

describe("ActivityLogSummaryCell", () => {
    // কাজের পরিবর্তনের ইতিহাস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows a dash when there is no change»।
    it("Activity log summary: shows a dash when there is no change", () => {
        render(<ActivityLogSummaryCell />);

        expect(screen.getByText("—")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument();
    });

    // কাজের পরিবর্তনের ইতিহাস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «expands a long summary and collapses it again»।
    it("Activity log summary: expands a long summary and collapses it again", async () => {
        const user = userEvent.setup();
        const summary = "Name: A very long original customer name that stays clipped until show more → A very long updated customer name that stays clipped";

        render(
            <ActivityLogSummaryCell
                changes={{
                    old: { name: "A very long original customer name that stays clipped until show more" },
                    attributes: { name: "A very long updated customer name that stays clipped" },
                }}
            />
        );

        const showMore = screen.getByRole("button", { name: "Show more" });
        expect(screen.getByText(`${summary.slice(0, 120)}…`)).toBeInTheDocument();
        expect(screen.queryByText(summary)).not.toBeInTheDocument();
        expect(showMore.parentElement).toHaveClass("min-w-full");
        expect(showMore.parentElement).not.toHaveClass("max-w-[200px]");

        await user.click(showMore);

        expect(screen.getByText(summary)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Show less" })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Show less" }));

        expect(screen.getByText(`${summary.slice(0, 120)}…`)).toBeInTheDocument();
        expect(screen.queryByText(summary)).not.toBeInTheDocument();
    });
});

describe("activity log column widths", () => {
    // কাজের পরিবর্তনের ইতিহাস যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps action by and date at least 150px»।
    it("Activity log summary: keeps action by and date at least 150px", () => {
        const columns = getActivityLogColumns(() => undefined);
        const actionBy = columns.find(
            (column) => "accessorKey" in column && column.accessorKey === "description"
        );
        const date = columns.find(
            (column) => "accessorKey" in column && column.accessorKey === "updated_at"
        );

        expect(actionBy?.meta?.className).toContain("min-w-[150px]");
        expect(date?.meta?.className).toContain("min-w-[150px]");
    });
});

describe("activity log IP column", () => {
    // প্রতিটি এন্ট্রির আইপি ঠিকানা দেখানো হয়, আইপি না থাকলে ড্যাশ দেখায় কিনা যাচাই
    it("Activity log IP column: shows the entry's IP address, or a dash when it has none", () => {
        const column = getActivityLogColumns(() => undefined).find(
            (item) => "accessorKey" in item && item.accessorKey === "ip_address"
        );
        const cell = column?.cell as (context: { row: { original: Record<string, unknown> } }) => React.ReactNode;
        const base = { id: 1, subject: "Vendor", description: "created by Kamol", updated_at: "12-Dec-26" };

        const { rerender } = render(<>{cell({ row: { original: { ...base, ip_address: "203.0.113.7" } } })}</>);
        expect(screen.getByText("203.0.113.7")).toBeInTheDocument();

        rerender(<>{cell({ row: { original: { ...base, ip_address: null } } })}</>);
        expect(screen.getByText("—")).toBeInTheDocument();
    });
});
