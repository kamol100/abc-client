import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientMyRouter from "@/components/client-area/router/client-my-router";
import type { MyRouterView } from "@/components/clients/router/client-router-type";

type QueryOptions = {
    url: string;
    refetchInterval?: (query: { state: { data?: { data?: MyRouterView } } }) => number | false;
};

const api = vi.hoisted(() => ({
    result: {} as { data?: unknown; isLoading?: boolean; isError?: boolean },
    queries: [] as QueryOptions[],
    mutations: [] as Array<{ url: string; method?: string }>,
}));

// The dialogs import the server action; it is never called here.
vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key),
        i18n: { language: "en" },
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: QueryOptions) => {
        api.queries.push(options);
        return api.result;
    },
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: { url: string; method?: string }) => {
        const send = () => {
            api.mutations.push(options);
            return Promise.resolve({});
        };
        return { mutate: send, mutateAsync: send, isPending: false };
    },
}));

vi.mock("@tanstack/react-query", async (original) => ({
    ...(await original<typeof import("@tanstack/react-query")>()),
    useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("@/lib/helper/helper", async (original) => ({
    ...(await original<typeof import("@/lib/helper/helper")>()),
    formatRelativeTime: () => "2 minutes ago",
}));

const view = (overrides: Partial<MyRouterView> = {}): MyRouterView => ({
    available: true,
    router: { manufacturer: "TP-Link", model: "TL-WR850N", online: true, last_inform_at: "2026-12-21T10:00:00+06:00" },
    acs_reachable: true,
    wifi: [{ network: 1, ssid: "kamol", enabled: true, can_set_password: true }],
    devices: [{ name: "OnePlus-Nord", ip: "192.168.0.100", mac: "72:6E:38:0F:72:87", active: true }],
    limits: { wifi: { max: 5, left: 5 }, reboot: { max: 5, left: 3 } },
    actions: [],
    ...overrides,
});

const show = (data: MyRouterView) => {
    api.result = { data: { data }, isLoading: false, isError: false };
    return render(<ClientMyRouter />);
};

describe("client portal: my router", () => {
    beforeEach(() => {
        api.result = {};
        api.queries.length = 0;
        api.mutations.length = 0;
    });

    // ক্লায়েন্ট নিজের রাউটারের নাম, অবস্থা, Wi-Fi, যুক্ত ডিভাইস ও ২৪ ঘণ্টায় বাকি অনুরোধ দেখতে পায় কি না যাচাই করি।
    it("My router: shows the client's own router, Wi-Fi, connected devices and what is left in 24 hours", () => {
        show(view());

        expect(api.queries[0].url).toBe("client-router");
        expect(screen.getByText("TP-Link TL-WR850N")).toBeInTheDocument();
        expect(screen.getByText("client.router.online")).toBeInTheDocument();
        expect(screen.getByText("kamol")).toBeInTheDocument();
        expect(screen.getByText("OnePlus-Nord")).toBeInTheDocument();
        expect(screen.getByTestId("my-router-limits")).toHaveTextContent(
            'client_router.left_today:{"wifi":5,"reboot":3,"max":5}',
        );
        // Nothing a client has no use for: serial, WAN address, who sent a request.
        expect(screen.queryByText("client.router.serial")).not.toBeInTheDocument();
        expect(screen.queryByText("client.router.wan_ip")).not.toBeInTheDocument();
    });

    // সীমা শেষ হলে সেই বোতামটি বন্ধ থাকে, অন্যটি চালু থাকে কি না যাচাই করি।
    it("My router: disables a button once its 24-hour limit is used up and leaves the other one working", () => {
        show(view({ limits: { wifi: { max: 5, left: 0 }, reboot: { max: 5, left: 1 } } }));

        const actions = within(screen.getByTestId("my-router-actions"));
        expect(actions.getByRole("button", { name: "client.router.wifi.change" })).toBeDisabled();
        expect(actions.getByRole("button", { name: "client.router.reboot.button" })).toBeEnabled();
    });

    // রিবুট নিশ্চিত করলে ক্লায়েন্ট পোর্টালের নিজের রুটে অনুরোধ যায়, আর ক্লায়েন্টের জন্য লেখা সতর্কবার্তা দেখায় কি না যাচাই করি।
    it("My router: confirms a reboot with the client's own wording and sends it to the portal's route", async () => {
        const user = userEvent.setup();
        show(view());

        await user.click(screen.getByRole("button", { name: "client.router.reboot.button" }));
        expect(await screen.findByText("client_router.reboot_confirm")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "common.confirm" }));

        expect(api.mutations).toEqual([expect.objectContaining({ url: "/client-router/reboot", method: "POST" })]);
    });

    // অপেক্ষমাণ অনুরোধ থাকলে পাতাটি নিজে থেকে আবার তথ্য আনে, না থাকলে আনে না কি না যাচাই করি।
    it("My router: reads again every 15 seconds only while a request is waiting for the router", () => {
        show(view());
        const interval = api.queries[0].refetchInterval!;
        const waiting = view({
            actions: [{ uuid: "a1", action: "reboot", status: "pending", detail: null, error: null, created_at: null, applied_at: null }],
        });

        expect(interval({ state: { data: { data: view() } } })).toBe(false);
        expect(interval({ state: { data: { data: waiting } } })).toBe(15_000);
    });

    // অনুরোধের তালিকায় কী বদলেছে ও তার অবস্থা দেখায়, ব্যর্থ হলে কারণও দেখায় কি না যাচাই করি।
    it("My router: lists recent requests with what changed, their state and a failure's reason", () => {
        show(
            view({
                actions: [
                    { uuid: "a1", action: "wifi", status: "applied", detail: { ssid: "Home", password_changed: true }, error: null, created_at: "2026-12-21T10:00:00+06:00", applied_at: null },
                    { uuid: "a2", action: "reboot", status: "failed", detail: null, error: "Request denied", created_at: "2026-12-21T09:00:00+06:00", applied_at: null },
                ],
            }),
        );

        const list = within(screen.getByTestId("my-router-requests"));
        expect(list.getByText('client.router.requests.wifi_name:{"name":"Home"}, client.router.requests.wifi_password')).toBeInTheDocument();
        expect(list.getByText("client.router.status.applied")).toBeInTheDocument();
        expect(list.getByText("2 minutes ago · Request denied")).toBeInTheDocument();
    });

    // সেবা চালু না থাকলে বা রাউটার যুক্ত না থাকলে শুধু একটি বার্তা দেখায়, কোনো বোতাম নয় কি না যাচাই করি।
    it("My router: shows one message and no buttons when the provider does not offer it", () => {
        show({ available: false });

        expect(screen.getByTestId("my-router-message")).toHaveTextContent("client_router.unavailable.title");
        expect(screen.queryByTestId("my-router-actions")).not.toBeInTheDocument();
    });

    // লোড হওয়ার সময় ও ব্যর্থ হলে একই উচ্চতার জায়গা ধরে রাখে কি না যাচাই করি।
    it("My router: keeps the same space while loading and when loading fails", () => {
        api.result = { isLoading: true };
        const { unmount } = render(<ClientMyRouter />);
        expect(screen.getByTestId("my-router-loading").className).toContain("min-h-[53.75rem]");
        unmount();

        api.result = { isLoading: false, isError: true };
        render(<ClientMyRouter />);
        expect(screen.getByTestId("my-router-message").className).toContain("min-h-[53.75rem]");
        expect(screen.getByTestId("my-router-message")).toHaveTextContent("client.router.load_failed");
    });
});
