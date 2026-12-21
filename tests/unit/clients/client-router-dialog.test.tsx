import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientRouterDialog from "@/components/clients/router/client-router-dialog";
import type { ClientRouterView } from "@/components/clients/router/client-router-type";

type QueryOptions = {
    url: string;
    enabled?: boolean;
    refetchInterval?: (query: { state: { data?: { data?: ClientRouterView } } }) => number | false;
};

const api = vi.hoisted(() => ({
    result: {} as { data?: unknown; isLoading?: boolean; isError?: boolean },
    queries: [] as QueryOptions[],
    mutations: [] as Array<{ url: string; method?: string; variables?: unknown }>,
}));
const granted = vi.hoisted(() => ({ names: [] as string[] }));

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
        const send = (variables?: unknown) => {
            api.mutations.push({ ...options, variables });
            return Promise.resolve({});
        };
        return { mutate: send, mutateAsync: send, isPending: false };
    },
}));

vi.mock("@tanstack/react-query", async (original) => ({
    ...(await original<typeof import("@tanstack/react-query")>()),
    useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => granted.names.includes(name) }),
}));

vi.mock("@/lib/helper/helper", async (original) => ({
    ...(await original<typeof import("@/lib/helper/helper")>()),
    formatRelativeTime: () => "2 minutes ago",
}));

const ALL = ["client-routers.view", "client-routers.wifi", "client-routers.reboot", "client-routers.bind"];

const VIEW: ClientRouterView = {
    enabled: true,
    acs_reachable: true,
    router: {
        uuid: "router-uuid",
        manufacturer: "TP-Link",
        model: "TL-WR850N",
        serial: "84D81BCAA52E",
        software_version: "3.16.0",
        pppoe_username: "rahim",
        wan_mac: "84:D8:1B:CA:A5:2F",
        wan_ip: "100.65.81.254",
        client_binding: "auto",
        last_inform_at: "2026-12-21T04:47:59+00:00",
        online: true,
    },
    wifi: [{ network: 1, ssid: "kamol", enabled: true, can_set_password: true }],
    devices: [{ name: "OnePlus-Nord", ip: "192.168.0.100", mac: "72:6E:38:0F:72:87", active: true }],
    actions: [
        {
            uuid: "a1",
            action: "wifi",
            status: "pending",
            detail: { network: 1, ssid: "kamol-home", password_changed: true },
            error: null,
            by: "Antor",
            created_at: "2026-12-21T04:30:00+00:00",
            applied_at: null,
        },
        {
            uuid: "a2",
            action: "reboot",
            status: "failed",
            detail: null,
            error: "Method not supported",
            by: "Antor",
            created_at: "2026-12-21T04:20:00+00:00",
            applied_at: null,
        },
    ],
};

const show = (view: ClientRouterView) => {
    api.result = { data: { success: true, data: view } };
};

function renderDialog(open = true) {
    return render(<ClientRouterDialog client={{ name: "Rahim" }} clientUuid="client-uuid" open={open} onOpenChange={() => {}} />);
}

describe("ClientRouterDialog", () => {
    beforeEach(() => {
        api.queries = [];
        api.mutations = [];
        granted.names = [...ALL];
        show(VIEW);
    });

    // ডায়ালগ খুললে রাউটারের মডেল, অবস্থা, Wi-Fi, সংযুক্ত ডিভাইস ও সাম্প্রতিক অনুরোধ দেখায় কি না যাচাই করি।
    it("Router dialog for a linked router: shows the model, status, Wi-Fi, connected devices and recent requests", () => {
        renderDialog();

        expect(screen.getByText("TP-Link TL-WR850N")).toBeInTheDocument();
        expect(screen.getByText("client.router.online")).toBeInTheDocument();
        expect(screen.getByText("84D81BCAA52E")).toBeInTheDocument();
        expect(screen.getByText("kamol")).toBeInTheDocument();
        expect(screen.getByText("OnePlus-Nord")).toBeInTheDocument();
        expect(screen.getByText('client.router.devices.section:{"count":1}')).toBeInTheDocument();

        const requests = within(screen.getByTestId("client-router-requests"));
        expect(requests.getByText('client.router.requests.wifi_name:{"name":"kamol-home"}, client.router.requests.wifi_password')).toBeInTheDocument();
        expect(requests.getByText("client.router.status.pending")).toBeInTheDocument();
        expect(requests.getByText("client.router.status.failed")).toBeInTheDocument();
        expect(requests.getByText(/Method not supported/)).toBeInTheDocument();
        expect(api.queries.at(-1)).toMatchObject({ url: "clients/client-uuid/router", enabled: true });
    });

    // ক্লায়েন্ট পোর্টাল থেকে ক্লায়েন্ট নিজে পাঠানো অনুরোধ স্টাফের তালিকায় ক্লায়েন্ট হিসেবে চিহ্নিত থাকে কি না যাচাই করি।
    it("Router dialog request sent by the client from the portal: marks it as the client's, and a staff request by the staff name", () => {
        show({
            ...VIEW,
            actions: [
                { ...VIEW.actions![1], uuid: "c1", status: "applied", error: null, by: "Rahim", by_client: true },
                { ...VIEW.actions![1], uuid: "s1", status: "applied", error: null, by: "Antor", by_client: false },
            ],
        });
        renderDialog();

        const requests = within(screen.getByTestId("client-router-requests"));
        expect(requests.getByText('client.router.requests.by_client:{"name":"Rahim"} · 2 minutes ago')).toBeInTheDocument();
        expect(requests.getByText("Antor · 2 minutes ago")).toBeInTheDocument();
    });

    // ডায়ালগ বন্ধ থাকলে রাউটারের তথ্য আনার অনুরোধ যায় না কি না যাচাই করি।
    it("Router dialog while closed: does not ask the API", () => {
        renderDialog(false);

        expect(api.queries.at(-1)).toMatchObject({ enabled: false });
    });

    // অপেক্ষমাণ অনুরোধ থাকলে ১৫ সেকেন্ড পরপর আবার তথ্য আনে, না থাকলে থামে কি না যাচাই করি।
    it("Router dialog with a waiting request: asks again every 15 seconds, and stops when none is waiting", () => {
        renderDialog();
        const interval = api.queries.at(-1)?.refetchInterval;

        expect(interval?.({ state: { data: { data: VIEW } } })).toBe(15_000);
        expect(interval?.({ state: { data: { data: { ...VIEW, actions: [VIEW.actions![1]] } } } })).toBe(false);
        expect(interval?.({ state: {} })).toBe(false);
    });

    // তথ্য আসার আগে লোডিং কাঠামো দেখায়, যাতে ডায়ালগের উচ্চতা না বদলায়, তা যাচাই করি।
    it("Router dialog while loading: shows the placeholder of the same height", () => {
        api.result = { isLoading: true };
        renderDialog();

        expect(screen.getByTestId("client-router-loading")).toHaveClass("min-h-[52.5rem]", "md:min-h-[43.5rem]");
        expect(screen.queryByTestId("client-router")).not.toBeInTheDocument();
    });

    // প্রতিটি বোতাম নিজের অনুমতি থাকলেই কেবল দেখা যায় কি না যাচাই করি।
    it("Router dialog with only the view permission: shows Refresh details and hides Change Wi-Fi, Reboot and Unlink", () => {
        granted.names = ["client-routers.view"];
        renderDialog();

        const actions = within(screen.getByTestId("client-router-actions"));
        expect(actions.getByRole("button", { name: /client\.router\.refresh\.button/ })).toBeInTheDocument();
        expect(actions.queryByRole("button", { name: /client\.router\.wifi\.change/ })).not.toBeInTheDocument();
        expect(actions.queryByRole("button", { name: /client\.router\.reboot\.button/ })).not.toBeInTheDocument();
        expect(actions.queryByRole("button", { name: /client\.router\.unlink\.button/ })).not.toBeInTheDocument();
    });

    // রিবুট বোতাম আগে নিশ্চিত করতে বলে, নিশ্চিত করলে তবেই রাউটারে রিবুটের অনুরোধ যায় কি না যাচাই করি।
    it("Router dialog Reboot: asks first, and sends the reboot only after Confirm", async () => {
        const user = userEvent.setup();
        renderDialog();

        await user.click(screen.getByRole("button", { name: /client\.router\.reboot\.button/ }));
        expect(screen.getByText("client.router.reboot.confirm")).toBeInTheDocument();
        expect(api.mutations).toEqual([]);

        await user.click(screen.getByRole("button", { name: /common\.confirm/ }));
        expect(api.mutations).toEqual([
            expect.objectContaining({ url: "/clients/client-uuid/router/reboot", method: "POST" }),
        ]);
    });

    // "তথ্য রিফ্রেশ" চাপলে রাউটারের কাছে আবার তথ্য চাওয়া হয় কি না যাচাই করি।
    it("Router dialog Refresh details: asks the router for its details again", async () => {
        const user = userEvent.setup();
        renderDialog();

        await user.click(screen.getByRole("button", { name: /client\.router\.refresh\.button/ }));

        expect(api.mutations).toEqual([
            expect.objectContaining({ url: "/clients/client-uuid/router/refresh", method: "POST" }),
        ]);
    });

    // রাউটার যুক্ত না থাকলে তা জানায়, আর যুক্ত করার অনুমতি থাকলেই "রাউটার যুক্ত করুন" দেখায় কি না যাচাই করি।
    it("Router dialog for a client without a router: says so, and offers Link router only with the link permission", () => {
        show({ enabled: true, router: null });
        const { unmount } = renderDialog();

        expect(screen.getByText("client.router.none.title")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /client\.router\.link\.button/ })).toBeInTheDocument();
        expect(screen.getByTestId("client-router-empty")).toHaveClass("min-h-[52.5rem]", "md:min-h-[43.5rem]");
        unmount();

        granted.names = ["client-routers.view"];
        renderDialog();
        expect(screen.queryByRole("button", { name: /client\.router\.link\.button/ })).not.toBeInTheDocument();
    });

    // রাউটার নিয়ন্ত্রণ চালু না থাকলে তা জানায় এবং রাউটার যুক্ত করার বোতাম দেখায় না কি না যাচাই করি।
    it("Router dialog while router control is off: says so and offers no Link router", () => {
        show({ enabled: false, router: null });
        renderDialog();

        expect(screen.getByText("client.router.off.title")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /client\.router\.link\.button/ })).not.toBeInTheDocument();
    });

    // রাউটার অফলাইন থাকলে বা রাউটার সার্ভার সাড়া না দিলে এক লাইনের নোট দেখায় কি না যাচাই করি।
    it("Router dialog for an offline router or a silent router server: explains it in the one-line note", () => {
        show({ ...VIEW, router: { ...VIEW.router!, online: false } });
        const { unmount } = renderDialog();
        expect(screen.getByRole("status")).toHaveTextContent("client.router.offline_help");
        expect(screen.getByText("client.router.offline")).toBeInTheDocument();
        unmount();

        show({ ...VIEW, acs_reachable: false, wifi: [], devices: [] });
        renderDialog();
        expect(screen.getByRole("status")).toHaveTextContent("client.router.acs_unreachable");
        expect(screen.getByRole("status")).toHaveClass("min-h-5");
    });

    // তথ্য আনা ব্যর্থ হলে ভুলের বার্তা দেখায় কি না যাচাই করি।
    it("Router dialog when the API fails: shows the load error", () => {
        api.result = { isError: true };
        renderDialog();

        expect(screen.getByText("client.router.load_failed")).toBeInTheDocument();
    });
});
