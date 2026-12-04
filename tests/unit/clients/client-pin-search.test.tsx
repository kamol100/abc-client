import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClientPinSearch, { CLIENT_VIEW_SEARCH_DEBOUNCE_MS } from "@/components/clients/workspace/client-pin-search";
import type { ClientRow } from "@/components/clients/client-type";

const search = vi.hoisted(() => ({
    rows: [] as Partial<ClientRow>[],
    calls: [] as { params?: Record<string, unknown>; enabled?: boolean; url?: string }[],
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: "en" },
    }),
}));

vi.mock("react-toastify", () => ({ toast: { info: vi.fn() } }));

const account = vi.hoisted(() => ({
    // null: a login without a staff profile, whose pins stay in the browser.
    context: null as null | { clientView: Record<string, unknown>; setClientView: (next: unknown) => void },
    staff: null as null | { id: number },
    saves: [] as unknown[],
}));

vi.mock("@/context/app-provider", () => ({
    DEFAULT_CLIENT_VIEW_SETTINGS: { list_layout: "page", button_style: "icons", pinned_clients: [] },
    toClientViewSettings: (raw: unknown) => raw,
    useProfile: () => ({ profile: { id: "staff-1", staff: account.staff } }),
    useSafeProfile: () => ({ profile: { id: "staff-1", staff: account.staff } }),
    useClientViewSettingsContext: () => account.context,
}));

vi.mock("@tanstack/react-query", async (original) => ({
    ...(await original<typeof import("@tanstack/react-query")>()),
    useQueryClient: () => ({ setQueryData: vi.fn() }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({
        isPending: false,
        mutateAsync: async (payload: unknown) => {
            account.saves.push(payload);
            return null;
        },
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { params?: Record<string, unknown>; enabled?: boolean; url?: string }) => {
        search.calls.push(options);
        return queryResult(options);
    },
}));

const queryResult = vi.hoisted(() => (options: { params?: Record<string, unknown>; enabled?: boolean }) => ({
        data: options.enabled && options.params?.any ? { success: true, data: { data: search.rows } } : undefined,
        isFetching: false,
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

const rahim: Partial<ClientRow> = { uuid: "client-rahim", name: "Rahim Uddin", sid: "ISP500", phone: "01711000000", status: 1 };
const karim: Partial<ClientRow> = { uuid: "client-karim", name: "Karim", sid: "ISP501", phone: "01811000000", status: 0 };

const input = () => screen.getByTestId("client-pin-search");

function typeSearch(value: string) {
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value } });
    act(() => {
        vi.advanceTimersByTime(CLIENT_VIEW_SEARCH_DEBOUNCE_MS);
    });
}

/** Pins every search result, then empties the box (the list of pins shows, as the box keeps the focus). */
function pinBothClients() {
    typeSearch("01");
    screen.getAllByTestId("client-pin-toggle").forEach((button) => fireEvent.click(button));
    fireEvent.change(input(), { target: { value: "" } });
}

describe("Client workspace search with pins", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        window.localStorage.clear();
        search.rows = [rahim, karim];
        search.calls = [];
        account.context = null;
        account.staff = null;
        account.saves = [];
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    // কোনো পিন না থাকলে সার্চ বক্সে পিন বাটন থাকে না এবং ফোকাসে কোনো তালিকা খোলে না কি না যাচাই করি।
    it("Search box without pins: no pin button and no list on focus", () => {
        render(<ClientPinSearch onSelect={vi.fn()} />);
        fireEvent.focus(input());

        expect(screen.queryByTestId("client-pin-show")).toBeNull();
        expect(screen.queryByTestId("client-pin-list")).toBeNull();
    });

    // সার্চ ফলাফল থেকে পিন করলে ক্লায়েন্ট লোড হয় না, আর খালি বক্সে ফোকাস করলে পিন করা তালিকা দেখায় কি না যাচাই করি।
    it("Pin from a search result: the client is not opened and shows in the pinned list on focus", () => {
        const onSelect = vi.fn();
        render(<ClientPinSearch onSelect={onSelect} />);

        pinBothClients();

        expect(onSelect).not.toHaveBeenCalled();
        const items = screen.getAllByTestId("client-pin-item");
        expect(items).toHaveLength(2);
        expect(screen.getByTestId("client-pin-list").textContent).toContain("Rahim Uddin");
    });

    // পিন করা ক্লায়েন্টে ক্লিক করলে সার্চের মতোই সেই ক্লায়েন্ট লোড হয় কি না যাচাই করি।
    it("Click a pinned client: that client is opened", () => {
        const onSelect = vi.fn();
        render(<ClientPinSearch onSelect={onSelect} />);
        pinBothClients();

        fireEvent.click(screen.getByText("Rahim Uddin"));

        expect(onSelect).toHaveBeenCalledWith("client-rahim");
    });

    // একটি পিনের ডিলিট আইকনে ক্লিক করলে শুধু সেই পিন সরে যায় এবং ক্লায়েন্ট লোড হয় না কি না যাচাই করি।
    it("Delete icon on one pinned client: only that pin is removed", () => {
        const onSelect = vi.fn();
        render(<ClientPinSearch onSelect={onSelect} />);
        pinBothClients();

        fireEvent.click(screen.getAllByTestId("client-pin-remove")[0]);

        expect(screen.getAllByTestId("client-pin-item")).toHaveLength(1);
        expect(onSelect).not.toHaveBeenCalled();
    });

    // পিন থাকলে সার্চ বক্সে পিন আইকন দেখায়; তালিকা খোলা থাকলে সেটি ডিলিট আইকন হয় এবং ক্লিকে সব পিন মুছে যায় কি না যাচাই করি।
    it("Pin button in the search box: opens the pinned list, then becomes the delete button that removes all pins after a confirmation", () => {
        render(<ClientPinSearch onSelect={vi.fn()} />);
        pinBothClients();

        // The list is closed: the button is the pin indicator.
        fireEvent.keyDown(input(), { key: "Escape" });
        expect(screen.queryByTestId("client-pin-list")).toBeNull();
        fireEvent.click(screen.getByTestId("client-pin-show"));
        expect(screen.getAllByTestId("client-pin-item")).toHaveLength(2);

        // The list is open: the same button asks first, and nothing is removed until the answer.
        fireEvent.click(screen.getByTestId("client-pin-clear-all"));
        expect(window.localStorage.getItem("client-view-pins:staff-1")).not.toBe("[]");
        fireEvent.click(screen.getByRole("button", { name: "client.workspace.clear_pins" }));
        expect(screen.queryByTestId("client-pin-list")).toBeNull();
        expect(screen.queryByTestId("client-pin-show")).toBeNull();
        expect(window.localStorage.getItem("client-view-pins:staff-1")).toBe("[]");
    });

    // স্টাফ অ্যাকাউন্ট থাকলে পিন ব্রাউজারে নয়, অ্যাকাউন্টে সেভ হয় (ক্লায়েন্ট আইডির তালিকা পাঠানো হয়) কি না যাচাই করি।
    it("Pin with a staff account: the pin is saved on the account, not in the browser", () => {
        account.staff = { id: 7 };
        account.context = {
            clientView: { list_layout: "page", button_style: "icons", pinned_clients: [] },
            setClientView: vi.fn(),
        };
        render(<ClientPinSearch onSelect={vi.fn()} />);

        typeSearch("01");
        fireEvent.click(screen.getAllByTestId("client-pin-toggle")[0]);

        expect(account.saves).toEqual([{ client_view: { pinned_clients: ["client-rahim"] } }]);
        expect(window.localStorage.getItem("client-view-pins:staff-1")).toBeNull();
    });

    // পিনগুলো ব্রাউজারে থেকে যায়: পেজ আবার খুললে আগের পিন দেখা যায় কি না যাচাই করি।
    it("Pins after reopening the page: the earlier pins are still listed", () => {
        const first = render(<ClientPinSearch onSelect={vi.fn()} />);
        pinBothClients();
        first.unmount();

        render(<ClientPinSearch onSelect={vi.fn()} />);
        fireEvent.focus(input());

        expect(screen.getAllByTestId("client-pin-item")).toHaveLength(2);
    });

    // খোলা ক্লায়েন্ট পিন করা না থাকলে খালি সার্চ বক্সে ফোকাস করলে উপরে "এই ক্লায়েন্টকে পিন করুন" সারি দেখায় এবং ক্লিকে পিন হয় কি না যাচাই করি।
    it("Pin this client row: focusing the empty box offers to pin the open client, and a click pins it without opening anything", () => {
        const onSelect = vi.fn();
        render(<ClientPinSearch currentClientId="client-rahim" currentClient={rahim} onSelect={onSelect} />);
        fireEvent.focus(input());

        const row = screen.getByTestId("client-pin-current");
        expect(row).toHaveTextContent("client.workspace.pin_current");
        expect(row).toHaveTextContent("Rahim Uddin");
        fireEvent.click(row);

        expect(onSelect).not.toHaveBeenCalled();
        expect(screen.queryByTestId("client-pin-current")).toBeNull();
        expect(screen.getAllByTestId("client-pin-item")).toHaveLength(1);
        expect(screen.getByTestId("client-pin-item")).toHaveTextContent("Rahim Uddin");
    });

    // খোলা ক্লায়েন্ট আগে থেকেই পিন করা থাকলে "এই ক্লায়েন্টকে পিন করুন" সারি দেখায় না কি না যাচাই করি।
    it("Pin this client row: not offered when the open client is already pinned", () => {
        render(<ClientPinSearch currentClientId="client-karim" currentClient={karim} onSelect={vi.fn()} />);
        pinBothClients();

        expect(screen.getAllByTestId("client-pin-item")).toHaveLength(2);
        expect(screen.queryByTestId("client-pin-current")).toBeNull();
    });

    // টাইপ থামার পরেই ক্লায়েন্ট লিস্টের any সার্চ দিয়ে API ডাকা হয় কি না যাচাই করি।
    it("Client view search: asks the client list API with the any filter only after typing stops", () => {
        render(<ClientPinSearch onSelect={vi.fn()} />);
        fireEvent.focus(input());
        fireEvent.change(input(), { target: { value: " rahim " } });

        expect(search.calls.at(-1)?.enabled).toBe(false);

        act(() => {
            vi.advanceTimersByTime(CLIENT_VIEW_SEARCH_DEBOUNCE_MS);
        });

        expect(search.calls.at(-1)).toMatchObject({ url: "clients", params: { any: "rahim" }, enabled: true });
    });

    // ফলাফল ড্রপডাউনে নাম, SID, ফোন, PPPoE ও ঠিকানা দেখায় কিনা যাচাই করি।
    it("Client view search: lists each found client with name, SID, phone, PPPoE username and address", () => {
        search.rows = [{ ...rahim, pppoe_username: "rahim", current_address: "Mirpur 10" }, karim];
        render(<ClientPinSearch onSelect={vi.fn()} />);
        typeSearch("i");

        const results = screen.getAllByTestId("client-pin-search-result");
        expect(results).toHaveLength(2);
        expect(results[0]).toHaveTextContent("Rahim Uddin");
        expect(results[0]).toHaveTextContent("ISP500");
        expect(results[0]).toHaveTextContent("01711000000 · rahim · Mirpur 10");
    });

    // প্রতিটি ফলাফলে সক্রিয় হলে সবুজ, নিষ্ক্রিয় হলে লাল স্ট্যাটাস ব্যাজ দেখায় কিনা যাচাই করি।
    it("Client view search: shows a green Active badge or a red Inactive badge on each client", () => {
        render(<ClientPinSearch onSelect={vi.fn()} />);
        typeSearch("i");

        const [active, inactive] = screen.getAllByTestId("client-pin-search-status");
        expect(active).toHaveTextContent("common.active");
        expect(active.className).toContain("theme-badge-success");
        expect(inactive).toHaveTextContent("common.inactive");
        expect(inactive.className).toContain("theme-badge-danger");
    });

    // কোনো ক্লায়েন্টে ক্লিক করলে সেই ক্লায়েন্ট লোড হয় এবং সার্চ বক্স খালি হয়ে লিস্ট বন্ধ হয় কিনা যাচাই করি।
    it("Client view search: loads the clicked client, then empties the box and closes the list", () => {
        const onSelect = vi.fn();
        render(<ClientPinSearch currentClientId="client-rahim" onSelect={onSelect} />);
        typeSearch("i");

        fireEvent.click(screen.getByText("Karim"));

        expect(onSelect).toHaveBeenCalledWith("client-karim");
        expect(input()).toHaveValue("");
        expect(screen.queryByTestId("client-pin-search-list")).not.toBeInTheDocument();
    });

    // যে ক্লায়েন্ট এখন খোলা, তাকে আবার বাছলে নতুন করে লোড হয় না, শুধু লিস্ট বন্ধ হয় কিনা যাচাই করি।
    it("Client view search: picking the client already on screen only closes the list", () => {
        const onSelect = vi.fn();
        render(<ClientPinSearch currentClientId="client-rahim" onSelect={onSelect} />);
        typeSearch("rahim");

        expect(screen.getByText("client.view_search.current")).toBeInTheDocument();
        fireEvent.click(screen.getByText("Rahim Uddin"));

        expect(onSelect).not.toHaveBeenCalled();
        expect(screen.queryByTestId("client-pin-search-list")).not.toBeInTheDocument();
    });

    // কিছু না পেলে "কোনো ক্লায়েন্ট পাওয়া যায়নি" বার্তা দেখায় কিনা যাচাই করি।
    it("Client view search: says no client was found when the search returns nothing", () => {
        search.rows = [];
        render(<ClientPinSearch onSelect={vi.fn()} />);
        typeSearch("zzz");

        expect(screen.getByText("client.view_search.empty")).toBeInTheDocument();
    });

    // কীবোর্ডের নিচের তীর ও Enter দিয়ে ক্লায়েন্ট বাছা যায় কিনা যাচাই করি।
    it("Client view search: picks a client with the arrow keys and Enter", () => {
        const onSelect = vi.fn();
        render(<ClientPinSearch onSelect={onSelect} />);
        typeSearch("i");

        fireEvent.keyDown(input(), { key: "ArrowDown" });
        fireEvent.keyDown(input(), { key: "Enter" });

        expect(onSelect).toHaveBeenCalledWith("client-karim");
    });
});
