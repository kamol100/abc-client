import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientCount from "@/components/clients/client-count";

const activityQuery = vi.hoisted(() => ({
    data: undefined as { data: unknown } | undefined,
    isLoading: true,
    isFetching: true,
    isError: false,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: "en" },
    }),
}));

const activityOptions = vi.hoisted(() => ({ last: undefined as { params?: Record<string, string> } | undefined }));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { params?: Record<string, string> }) => {
        activityOptions.last = options;
        return activityQuery;
    },
}));

const activityRow = () => screen.getByTestId("client-activity");

const visibleNumbers = () =>
    [...activityRow().querySelectorAll(".absolute.inset-0")].map((node) => node.textContent);

describe("ClientCount layout", () => {
    beforeEach(() => {
        activityQuery.data = undefined;
        activityQuery.isLoading = true;
        activityQuery.isFetching = true;
        activityQuery.isError = false;
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the mobile count row in place while the numbers load»।
    it("Client count layout: keeps the mobile count row in place while the numbers load", () => {
        const { rerender } = render(<ClientCount />);

        const loadingRow = activityRow();
        expect(loadingRow).toHaveClass("min-h-5");
        expect(loadingRow.querySelectorAll(".animate-pulse")).toHaveLength(4);
        expect(screen.getByText("client.title_plural")).toBeInTheDocument();
        expect(screen.getByText("client.activity.online")).toBeInTheDocument();
        expect(screen.getByText("client.activity.offline")).toBeInTheDocument();
        expect(screen.getByText("client.activity.disabled")).toBeInTheDocument();

        activityQuery.data = { data: { total: 10, online: 6, offline: 0, disabled: 1 } };
        activityQuery.isLoading = false;
        activityQuery.isFetching = false;
        rerender(<ClientCount />);

        expect(activityRow()).toBe(loadingRow);
        expect(activityRow().querySelectorAll(".animate-pulse")).toHaveLength(0);
        expect(visibleNumbers()).toEqual(["10", "6", "3", "1"]);

        activityQuery.isFetching = true;
        rerender(<ClientCount />);

        expect(activityRow().querySelectorAll(".animate-pulse")).toHaveLength(0);
        expect(visibleNumbers()).toEqual(["10", "6", "3", "1"]);
    });

    // তালিকার ফিল্টার (জোন, স্ট্যাটাস) গণনার অনুরোধেও যায় কিনা যাচাই করে, যাতে সংখ্যা ফিল্টার করা তালিকার সাথে মেলে
    it("Client count filter: asks for the counts with the client list filters", () => {
        render(<ClientCount params={{ zone_id: "5", status: "1" }} />);

        expect(activityOptions.last?.params).toEqual({ zone_id: "5", status: "1" });
    });

    // অনলাইন, অফলাইন ও ডিসেবল সংখ্যায় ক্লিক করলে সেই ফিল্টার বাছাই হয় এবং আবার ক্লিকে মুছে যায় কিনা যাচাই করে
    it("Client count filter: selects online, offline and disabled on click and clears the selected one on a second click", () => {
        activityQuery.data = { data: { total: 10, online: 6, offline: 0, disabled: 1 } };
        activityQuery.isLoading = false;
        activityQuery.isFetching = false;
        const onSelect = vi.fn();

        const { rerender } = render(<ClientCount selected={null} onSelect={onSelect} />);

        fireEvent.click(screen.getByRole("button", { name: "client.activity.online" }));
        fireEvent.click(screen.getByRole("button", { name: "client.activity.offline" }));
        fireEvent.click(screen.getByRole("button", { name: "client.activity.disabled" }));
        expect(onSelect.mock.calls).toEqual([["online"], ["offline"], ["disabled"]]);

        rerender(<ClientCount selected="offline" onSelect={onSelect} />);
        const offline = screen.getByRole("button", { name: "client.activity.offline" });
        expect(offline).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("button", { name: "client.activity.online" })).toHaveAttribute("aria-pressed", "false");

        fireEvent.click(offline);
        expect(onSelect).toHaveBeenLastCalledWith(null);
    });

    // হোভার করলে প্রতিটি আইটেমের লেখায় আন্ডারলাইন ক্লাস আছে কিনা যাচাই করে
    it("Client count filter: underlines each item label on hover", () => {
        activityQuery.data = { data: { total: 10, online: 6, offline: 0, disabled: 1 } };
        activityQuery.isLoading = false;
        activityQuery.isFetching = false;

        render(<ClientCount onSelect={vi.fn()} />);

        for (const key of ["online", "offline", "disabled"]) {
            expect(screen.getByText(`client.activity.${key}`)).toHaveClass("group-hover:underline");
        }
    });

    // ফিল্টার চালু থাকলে শেষে ক্রস বোতাম দেখায় এবং ক্লিকে ফিল্টার মুছে যায় কিনা যাচাই করে
    it("Client count filter: shows a clear button after the counts while a filter is on and clears it on click", () => {
        activityQuery.data = { data: { total: 10, online: 6, offline: 0, disabled: 1 } };
        activityQuery.isLoading = false;
        activityQuery.isFetching = false;
        const onSelect = vi.fn();

        const { rerender } = render(<ClientCount selected={null} onSelect={onSelect} />);
        expect(screen.queryByRole("button", { name: "common.clear" })).not.toBeInTheDocument();

        rerender(<ClientCount selected="disabled" onSelect={onSelect} />);
        const clear = screen.getByRole("button", { name: "common.clear" });
        expect(clear).not.toHaveClass("invisible");

        fireEvent.click(clear);
        expect(onSelect).toHaveBeenLastCalledWith(null);
    });
});
