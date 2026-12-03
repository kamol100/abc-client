import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Banknote, Boxes, Wallet } from "lucide-react";
import StatChips from "@/components/stat-chips";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

describe("StatChips", () => {
    // টাকার চিপে টাকার ফরম্যাট আর count চিপে শুধু সংখ্যা দেখায় কিনা যাচাই করি।
    it("Stat chips: shows money with two decimals and a count as a plain number", () => {
        render(
            <StatChips
                items={[
                    { key: "quantity", label: "qty", icon: Boxes, amount: 1500, format: "count" },
                    { key: "price", label: "price", icon: Banknote, amount: 1500 },
                ]}
            />,
        );

        // DisplayCount also renders a hidden full-value copy (it keeps the width), which holds the final format.
        const [quantity, price] = screen.getAllByRole("definition");
        expect(quantity).toHaveTextContent("1,500");
        expect(quantity.textContent).not.toContain(".00");
        expect(price).toHaveTextContent("1,500.00");
    });

    // একটি চিপ আলাদা করে লোড হলে শুধু সেটিতে স্কেলেটন দেখায় কিনা যাচাই করি।
    it("Stat chips: shows a skeleton only in the chip that is still loading", () => {
        const { container } = render(
            <StatChips
                items={[
                    { key: "balance", label: "balance", icon: Wallet, amount: 10, loading: true },
                    { key: "paid", label: "paid", icon: Banknote, amount: 20 },
                ]}
            />,
        );

        const [balance, paid] = screen.getAllByRole("definition");
        expect(balance.querySelector(".animate-pulse")).not.toBeNull();
        expect(paid.querySelector(".animate-pulse")).toBeNull();
        expect(container.querySelectorAll(".animate-pulse")).toHaveLength(1);
    });

    // tone দিলে আইকন ও অঙ্ক দুটোতেই থিমের রং বসে এবং className তালিকায় যোগ হয় কিনা যাচাই করি।
    it("Stat chips: applies the tone to the icon and amount and adds the className to the list", () => {
        const { container } = render(
            <StatChips
                items={[{ key: "due", label: "due", icon: Banknote, amount: 5, tone: "text-destructive" }]}
                className="ml-auto"
            />,
        );

        expect(container.querySelector("dl")).toHaveClass("ml-auto");
        expect(container.querySelector("dt svg")).toHaveClass("text-destructive");
        expect(screen.getByRole("definition")).toHaveClass("text-destructive");
    });
});
