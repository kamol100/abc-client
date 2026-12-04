import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClientViewSearch, { CLIENT_VIEW_SEARCH_DEBOUNCE_MS } from "@/components/clients/client-view-search";
import type { ClientRow } from "@/components/clients/client-type";

const search = vi.hoisted(() => ({
    calls: [] as { params?: Record<string, unknown>; enabled?: boolean; url: string }[],
    rows: [] as Partial<ClientRow>[],
    isFetching: false,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: "en" },
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { params?: Record<string, unknown>; enabled?: boolean; url: string }) => {
        search.calls.push(options);
        const any = options.params?.any;
        return {
            data: options.enabled && any ? { success: true, data: { data: search.rows } } : undefined,
            isFetching: search.isFetching,
        };
    },
}));

vi.mock("@/components/clients/client-detail-query", () => ({
    useClientDetailPrefetch: () => ({}),
}));

// jsdom has neither; the cmdk list measures itself and scrolls the picked row into view.
class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= function scrollIntoView() {};

const rahim: Partial<ClientRow> = {
    uuid: "client-rahim",
    name: "Rahim Uddin",
    sid: "ISP500",
    phone: "01711000000",
    pppoe_username: "rahim",
    current_address: "Mirpur 10",
    status: 1,
};

const karim: Partial<ClientRow> = { uuid: "client-karim", name: "Karim", sid: "ISP501", phone: "01811000000", status: 0 };

function typeSearch(value: string) {
    const input = screen.getByTestId("client-view-search");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value } });
    act(() => {
        vi.advanceTimersByTime(CLIENT_VIEW_SEARCH_DEBOUNCE_MS);
    });
    return input;
}

describe("Client view search", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        search.calls = [];
        search.rows = [rahim, karim];
        search.isFetching = false;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    // ক্লায়েন্ট ভিউয়ের সার্চ যাচাই করি: টাইপ থামার পরেই ক্লায়েন্ট লিস্টের any সার্চ দিয়ে API ডাকা হয়।
    it("Client view search: asks the client list API with the any filter only after typing stops", () => {
        render(<ClientViewSearch onSelect={vi.fn()} />);
        const input = screen.getByTestId("client-view-search");
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: " rahim " } });

        expect(search.calls.at(-1)?.enabled).toBe(false);

        act(() => {
            vi.advanceTimersByTime(CLIENT_VIEW_SEARCH_DEBOUNCE_MS);
        });

        expect(search.calls.at(-1)).toMatchObject({ url: "clients", params: { any: "rahim" }, enabled: true });
    });

    // ফলাফল ড্রপডাউনে নাম, SID, ফোন, PPPoE ও ঠিকানা দেখায় কিনা যাচাই করি।
    it("Client view search: lists each found client with name, SID, phone, PPPoE username and address", () => {
        render(<ClientViewSearch onSelect={vi.fn()} />);
        typeSearch("i");

        const results = screen.getAllByTestId("client-view-search-result");
        expect(results).toHaveLength(2);
        expect(results[0]).toHaveTextContent("Rahim Uddin");
        expect(results[0]).toHaveTextContent("ISP500");
        expect(results[0]).toHaveTextContent("01711000000 · rahim · Mirpur 10");
    });

    // প্রতিটি ফলাফলে সক্রিয় হলে সবুজ, নিষ্ক্রিয় হলে লাল স্ট্যাটাস ব্যাজ দেখায় কিনা যাচাই করি।
    it("Client view search: shows a green Active badge or a red Inactive badge on each client", () => {
        render(<ClientViewSearch onSelect={vi.fn()} />);
        typeSearch("i");

        const [active, inactive] = screen.getAllByTestId("client-view-search-status");
        expect(active).toHaveTextContent("common.active");
        expect(active.className).toContain("theme-badge-success");
        expect(inactive).toHaveTextContent("common.inactive");
        expect(inactive.className).toContain("theme-badge-danger");
    });

    // কোনো ক্লায়েন্টে ক্লিক করলে সেই ক্লায়েন্ট লোড হয় এবং সার্চ বক্স খালি হয়ে লিস্ট বন্ধ হয় কিনা যাচাই করি।
    it("Client view search: loads the clicked client, then empties the box and closes the list", () => {
        const onSelect = vi.fn();
        render(<ClientViewSearch currentClientId="client-rahim" onSelect={onSelect} />);
        const input = typeSearch("i");

        fireEvent.click(screen.getByText("Karim"));

        expect(onSelect).toHaveBeenCalledWith("client-karim");
        expect(input).toHaveValue("");
        expect(screen.queryByTestId("client-view-search-list")).not.toBeInTheDocument();
    });

    // যে ক্লায়েন্ট এখন খোলা, তাকে আবার বাছলে নতুন করে লোড হয় না, শুধু লিস্ট বন্ধ হয় কিনা যাচাই করি।
    it("Client view search: picking the client already on screen only closes the list", () => {
        const onSelect = vi.fn();
        render(<ClientViewSearch currentClientId="client-rahim" onSelect={onSelect} />);
        typeSearch("rahim");

        expect(screen.getByText("client.view_search.current")).toBeInTheDocument();
        fireEvent.click(screen.getByText("Rahim Uddin"));

        expect(onSelect).not.toHaveBeenCalled();
        expect(screen.queryByTestId("client-view-search-list")).not.toBeInTheDocument();
    });

    // কিছু না পেলে "কোনো ক্লায়েন্ট পাওয়া যায়নি" বার্তা দেখায় কিনা যাচাই করি।
    it("Client view search: says no client was found when the search returns nothing", () => {
        search.rows = [];
        render(<ClientViewSearch onSelect={vi.fn()} />);
        typeSearch("zzz");

        expect(screen.getByText("client.view_search.empty")).toBeInTheDocument();
    });

    // কীবোর্ডের নিচের তীর ও Enter দিয়ে ক্লায়েন্ট বাছা যায় কিনা যাচাই করি।
    it("Client view search: picks a client with the arrow keys and Enter", () => {
        const onSelect = vi.fn();
        render(<ClientViewSearch onSelect={onSelect} />);
        const input = typeSearch("i");

        fireEvent.keyDown(input, { key: "ArrowDown" });
        fireEvent.keyDown(input, { key: "Enter" });

        expect(onSelect).toHaveBeenCalledWith("client-karim");
    });
});
