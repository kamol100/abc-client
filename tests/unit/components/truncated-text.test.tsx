import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import TruncatedText from "@/components/truncated-text";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

/** jsdom lays nothing out: tell the text how wide it is and how wide its box is. */
function setWidths(element: HTMLElement, scrollWidth: number, clientWidth: number) {
    Object.defineProperty(element, "scrollWidth", { configurable: true, value: scrollWidth });
    Object.defineProperty(element, "clientWidth", { configurable: true, value: clientWidth });
}

describe("Truncated text", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    // লেখা বক্সের চেয়ে লম্বা হলে কেটে দেখায় এবং মাউস রাখলে পুরো লেখা টুলটিপে দেখায় কি না যাচাই করি।
    it("Truncated text: a text wider than its box shows the whole text in a tooltip on hover", async () => {
        const user = userEvent.setup();
        render(<TruncatedText text="Mohammad Abdur Rahman Chowdhury" />);
        const text = screen.getByText("Mohammad Abdur Rahman Chowdhury");
        expect(text.className).toContain("truncate");
        setWidths(text, 320, 120);

        await user.hover(text);

        await waitFor(() => expect(screen.getByRole("tooltip")).toHaveTextContent("Mohammad Abdur Rahman Chowdhury"));
    });

    // লেখা বক্সে এঁটে গেলে মাউস রাখলেও কোনো টুলটিপ দেখায় না কি না যাচাই করি।
    it("Truncated text: a text that fits shows no tooltip on hover", async () => {
        const user = userEvent.setup();
        render(<TruncatedText text="Rahim" />);
        const text = screen.getByText("Rahim");
        setWidths(text, 40, 120);

        await user.hover(text);
        await new Promise((resolve) => setTimeout(resolve, 400));

        expect(screen.queryByRole("tooltip")).toBeNull();
    });
});
