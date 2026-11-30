import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MissingInvoiceButton from "@/components/invoices/missing-invoice-button";

const state = vi.hoisted(() => ({
    settled: true,
    data: undefined as unknown,
    options: undefined as Record<string, unknown> | undefined,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    }),
}));

vi.mock("@/hooks/use-page-settled", () => ({ default: () => state.settled }));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: Record<string, unknown>) => {
        state.options = options;
        return { data: state.data };
    },
}));

vi.mock("next/dynamic", () => ({ default: () => () => null }));

const countResponse = (count: unknown) => ({ success: true, data: { month: "2026-11", count } });

describe("MissingInvoiceButton count", () => {
    beforeEach(() => {
        state.settled = true;
        state.data = undefined;
        state.options = undefined;
    });

    // পেজ লোড শেষ না হওয়া পর্যন্ত কাউন্টের রিকোয়েস্ট বন্ধ থাকে কি না দেখি।
    it("Missing invoice count: wait for the page to finish loading before asking for the count", () => {
        state.settled = false;
        render(<MissingInvoiceButton />);

        expect(state.options?.enabled).toBe(false);
        expect(screen.queryByTestId("missing-invoice-count")).not.toBeInTheDocument();
    });

    // পেজ লোড শেষে শুধু সংখ্যা চাওয়া হয় (count_only), পুরো তালিকা নয়—এটা দেখি।
    it("Missing invoice count: ask only for the number once the page has loaded", () => {
        render(<MissingInvoiceButton />);

        expect(state.options).toMatchObject({
            enabled: true,
            url: "invoices/missing",
            params: { count_only: 1 },
            queryKey: ["invoices-missing", "count"],
            pagination: false,
        });
    });

    // বাদ পড়া ইনভয়েস থাকলে বাটনে সংখ্যা ও লেবেলে সংখ্যা দেখায় কি না দেখি।
    it("Missing invoice count: show the number on the button and in its label", () => {
        state.data = countResponse(7);
        render(<MissingInvoiceButton />);

        expect(screen.getByTestId("missing-invoice-count")).toHaveTextContent("7");
        expect(screen.getByRole("button")).toHaveAccessibleName('invoice.missing.button_count {"count":7}');
    });

    // সংখ্যা ০ হলে বা রিকোয়েস্ট ব্যর্থ হলে কোনো ব্যাজ থাকে না—এটা দেখি।
    it("Missing invoice count: show no badge when nothing is missing or the count is unknown", () => {
        state.data = countResponse(0);
        const { unmount } = render(<MissingInvoiceButton />);
        expect(screen.queryByTestId("missing-invoice-count")).not.toBeInTheDocument();
        expect(screen.getByRole("button")).toHaveAccessibleName("invoice.missing.button");
        unmount();

        state.data = undefined;
        render(<MissingInvoiceButton />);
        expect(screen.queryByTestId("missing-invoice-count")).not.toBeInTheDocument();
    });

    // ৯৯-এর বেশি হলে ব্যাজে "99+" দেখায় কি না দেখি।
    it("Missing invoice count: show 99+ for more than 99", () => {
        state.data = countResponse(250);
        render(<MissingInvoiceButton />);

        expect(screen.getByTestId("missing-invoice-count")).toHaveTextContent("99+");
    });
});
