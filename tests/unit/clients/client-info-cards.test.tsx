import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ClientBasicView from "@/components/clients/basic-view";
import ClientViewSkeleton from "@/components/clients/client-view-skeleton";
import { CLIENT_INFO_ROWS } from "@/components/clients/client-info-card";

vi.mock("@/app/actions", () => ({
    useFetch: vi.fn(() => new Promise(() => undefined)),
}));

vi.mock("@/context/app-provider", async (original) => ({
    ...(await original<typeof import("@/context/app-provider")>()),
    usePermissions: () => ({ hasPermission: () => true }),
    useProfile: () => ({ profile: {} }),
    useSettings: () => ({ settings: { roles: ["Admin"] } }),
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function rowCounts(container: HTMLElement) {
    return [...container.querySelectorAll("[data-client-info-card], .rounded-xl")]
        .filter((card) => card.querySelector("[data-client-info-row]"))
        .map((card) => card.querySelectorAll("[data-client-info-row]").length);
}

function renderWithQuery(node: React.ReactNode) {
    return render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            {node}
        </QueryClientProvider>,
    );
}

describe("Client details cards", () => {
    // লোড হওয়ার সময় তিনটি কার্ডে ঠিক ততগুলো সারি থাকে যতগুলো স্কেলেটনে আঁকা হয়, যাতে ডেটা এলে কিছু সরে না কি না যাচাই করি।
    it("Client details cards: the cards have as many rows as the loading skeleton draws, so nothing moves when data arrives", () => {
        const expected = [CLIENT_INFO_ROWS.basic, CLIENT_INFO_ROWS.billing, CLIENT_INFO_ROWS.server];

        const cards = renderWithQuery(<ClientBasicView />);
        expect(rowCounts(cards.container)).toEqual(expected);
        cards.unmount();

        const skeleton = renderWithQuery(<ClientViewSkeleton variant="overlay" />);
        expect(rowCounts(skeleton.container)).toEqual(expected);
    });

    // বেসিক তথ্য কার্ডে ইমেইলের বদলে "তৈরি করেছেন" সারিতে স্টাফের নাম ও তৈরির সময় দেখায় কি না যাচাই করি।
    it("Client details cards: the basic card shows who added the client and when, and no email row", () => {
        const { container } = renderWithQuery(
            <ClientBasicView
                client={{ name: "Rahim", email: "rahim@example.test", created_by: { name: "Karim" }, created_at: "2026-11-12T12:44:04" }}
            />,
        );
        const basic = container.querySelector('[data-client-info-card="basic"]');
        const row = [...(basic?.querySelectorAll("[data-client-info-row]") ?? [])].find((item) =>
            item.textContent?.includes("client.basic_view.created_by"),
        );

        expect(row?.textContent).toContain("Karim 12 Nov 2026, 12:44");
        // Name and date are one line that is cut at the end, so a long name pushes the date out of view.
        const line = row?.querySelectorAll("[data-truncated-text]");
        expect(line).toHaveLength(1);
        expect(line?.[0]?.textContent).toBe("Karim 12 Nov 2026, 12:44");
        expect(basic?.textContent).not.toContain("common.email");
        expect(basic?.textContent).not.toContain("rahim@example.test");
    });

    // কে তৈরি করেছে জানা না থাকলে সারিতে শুধু তৈরির সময় থাকে, আর কিছুই না থাকলে ড্যাশ দেখায় কি না যাচাই করি।
    it("Client details cards: a client with no recorded creator shows only the time, or a dash when there is neither", () => {
        const createdRow = (node: React.ReactElement) =>
            [...renderWithQuery(node).container.querySelectorAll("[data-client-info-row]")].find((item) =>
                item.textContent?.includes("client.basic_view.created_by"),
            )?.textContent;

        expect(createdRow(<ClientBasicView client={{ name: "Rahim", created_by: null, created_at: "2026-11-12T12:44:04" }} />)).toBe(
            "client.basic_view.created_by12 Nov 2026, 12:44",
        );
        expect(createdRow(<ClientBasicView client={{ name: "Rahim", created_by: null }} />)).toBe("client.basic_view.created_by—");
    });

    // বেসিক তথ্য কার্ডে ক্লায়েন্টের নোট এক লাইনে (লম্বা হলে কাটা, পুরোটা টুলটিপে) দেখায়, আর নোট না থাকলে ড্যাশ দেখায় কি না যাচাই করি।
    it("Client details cards: the basic card shows the client's note on one cut line, or a dash when there is none", () => {
        const noteRow = (node: React.ReactElement) =>
            [...renderWithQuery(node).container.querySelectorAll('[data-client-info-card="basic"] [data-client-info-row]')].find(
                (item) => item.textContent?.includes("client.note.label"),
            );

        const long = "Call before visiting. The gate is locked after 9 pm and the router is on the second floor.";
        const row = noteRow(<ClientBasicView client={{ name: "Rahim", note: long }} />);
        const line = row?.querySelectorAll("[data-truncated-text]");
        expect(line).toHaveLength(1);
        expect(line?.[0]?.textContent).toBe(long);
        expect(line?.[0]?.className).toContain("truncate");

        expect(noteRow(<ClientBasicView client={{ name: "Rahim", note: null }} />)?.textContent).toBe("client.note.label—");
        expect(noteRow(<ClientBasicView client={{ name: "Rahim", note: "   " }} />)?.textContent).toBe("client.note.label—");
    });
});
