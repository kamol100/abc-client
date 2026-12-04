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
});
