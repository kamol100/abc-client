import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientRouterInfo, { ClientConnectionStatus, ClientIpPingButton } from "@/components/clients/client-router-info";
import { ClientRow } from "@/components/clients/client-type";
import { toast } from "react-toastify";

const useFetch = vi.hoisted(() => vi.fn());

vi.mock("@/app/actions", () => ({
    useFetch,
}));

vi.mock("@/components/clients/client-speed-widget", () => ({
    default: () => <span>speed</span>,
}));

vi.mock("react-toastify", () => ({
    toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, options?: { url?: string; ip?: string }) => {
            if (key === "client.basic_view.ping") return "Ping on this ip";
            if (key === "client.basic_view.ping_unavailable") return "ip not found";
            if (key === "client.basic_view.open_ip") return `Open ${options?.url}`;
            if (key === "client.basic_view.ping_again") return "Ping again";
            if (key === "client.basic_view.ping_failed") return `${options?.ip ?? ""} is unreachable`;
            if (key === "common.cancel") return "Cancel";
            if (key === "client.basic_view.ping_status_ok") return "OK";
            if (key === "client.basic_view.ping_status_timeout") return "timeout";
            if (key === "client.basic_view.ping_pinged") return "Pinged";
            if (key === "client.basic_view.ping_ok") return "OK";
            if (key === "client.basic_view.ping_timeout") return "Timeout";
            if (key === "client.basic_view.ping_loss") return "LOSS";
            return key;
        },
    }),
}));

const client = {
    id: "client-1",
    network: { id: 1, name: "Core" },
} as ClientRow;

function routerCalls() {
    return useFetch.mock.calls.filter((call) => String(call[0]?.url).includes("client-router-info"));
}

function pingCalls() {
    return useFetch.mock.calls.filter((call) => String(call[0]?.url).includes("client-ping"));
}

function reachablePing(host = "10.0.0.8") {
    return {
        success: true,
        data: {
            reachable: true,
            sent: 2,
            received: 1,
            timeout: 1,
            packet_loss: 50,
            replies: [
                { seq: 1, host, time: "1ms487us", size: "56", ttl: "64", status: "ok" },
                { seq: 2, host, time: null, size: null, ttl: null, status: "timeout" },
            ],
        },
    };
}

function renderPing(queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
})) {
    return render(
        <QueryClientProvider client={queryClient}>
            <ClientIpPingButton clientId="client-1" />
        </QueryClientProvider>
    );
}

describe("ClientRouterInfo ping button", () => {
    beforeEach(() => {
        useFetch.mockReset();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows a loading button until router information arrives»।
    it("Client router info: shows a loading button until router information arrives", async () => {
        let resolveRouter: (value: unknown) => void = () => undefined;
        useFetch.mockImplementation(
            () => new Promise((resolve) => {
                resolveRouter = resolve;
            })
        );

        renderPing();

        const loadingButton = screen.getByRole("button", { name: "Ping on this ip" });
        expect(loadingButton).toBeDisabled();
        expect(loadingButton).toHaveAttribute("aria-busy", "true");
        expect(screen.queryByText("10.0.0.8")).not.toBeInTheDocument();

        resolveRouter({
            success: true,
            data: { ip_address: "10.0.0.8", is_online: true },
        });

        await waitFor(() => {
            expect(screen.getByRole("button", { name: "Ping on this ip" })).toBeEnabled();
        });
        const pingButton = screen.getByRole("button", { name: "Ping on this ip" });
        expect(pingButton).not.toHaveAttribute("aria-busy");
        expect(routerCalls()).toHaveLength(1);
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «applies the button variant, defaulting to outline»।
    it("Client router info: applies the button variant, defaulting to outline", async () => {
        useFetch.mockResolvedValue({
            success: true,
            data: { ip_address: "10.0.0.8", is_online: true },
        });

        const { rerender } = renderPing();

        const outlined = await screen.findByRole("button", { name: "Ping on this ip" });
        expect(outlined.className).toContain("border-input");

        rerender(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientIpPingButton clientId="client-1" buttonVariant="ghost" />
            </QueryClientProvider>
        );

        const ghost = await screen.findByRole("button", { name: "Ping on this ip" });
        expect(ghost.className).not.toContain("border-input");
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «replaces the loading button when router information fails»।
    it("Client router info: replaces the loading button when router information fails", async () => {
        useFetch.mockResolvedValue({ success: false, message: "Client is offline" });

        renderPing();

        const unavailableButtons = await screen.findAllByRole("button", { name: "ip not found" });
        expect(unavailableButtons).toHaveLength(2);
        expect(unavailableButtons[0]).toBeDisabled();
        expect(unavailableButtons[1]).toBeDisabled();
        expect(unavailableButtons[0]).not.toHaveAttribute("aria-busy");
        expect(routerCalls()).toHaveLength(1);
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps ping disabled and does not call the ping API without a valid IP»।
    it("Client router info: keeps ping disabled and does not call the ping API without a valid IP", async () => {
        useFetch.mockResolvedValue({
            success: true,
            data: { ip_address: "not-an-ip", is_online: false },
        });
        const user = userEvent.setup();

        renderPing();

        const open = vi.spyOn(window, "open").mockImplementation(() => null);
        const unavailableButtons = await screen.findAllByRole("button", { name: "ip not found" });
        expect(unavailableButtons).toHaveLength(2);
        expect(unavailableButtons[0]).toBeDisabled();
        expect(unavailableButtons[1]).toBeDisabled();
        await user.click(unavailableButtons[0]);
        await user.click(unavailableButtons[1]);
        expect(pingCalls()).toHaveLength(0);
        expect(open).not.toHaveBeenCalled();

        await user.hover(unavailableButtons[0]);
        expect(await screen.findByRole("tooltip")).toHaveTextContent("ip not found");
        open.mockRestore();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «pings a valid IP and reuses the cached router response»।
    it("Client router info: pings a valid IP and reuses the cached router response", async () => {
        useFetch.mockImplementation(async ({ url }: { url: string }) => {
            if (url.includes("client-ping")) {
                return reachablePing();
            }

            return {
                success: true,
                data: { ip_address: "10.0.0.8", is_online: true },
            };
        });
        const user = userEvent.setup();
        const queryClient = new QueryClient({
            defaultOptions: { queries: { retry: false } },
        });

        const view = render(
            <QueryClientProvider client={queryClient}>
                <ClientIpPingButton clientId="client-1" />
                <ClientRouterInfo client={client} />
            </QueryClientProvider>
        );

        await waitFor(() => {
            expect(screen.getByRole("button", { name: "Ping on this ip" })).toBeEnabled();
        });
        expect(screen.getAllByRole("button", { name: "Ping on this ip" })).toHaveLength(1);
        expect(screen.getByText("10.0.0.8").closest("span")?.querySelector("button")).toBeNull();
        expect(routerCalls()).toHaveLength(1);

        const pingButton = screen.getByRole("button", { name: "Ping on this ip" });
        await user.hover(pingButton);
        expect(await screen.findByRole("tooltip")).toHaveTextContent("Ping on this ip");

        await user.click(pingButton);
        expect(await screen.findByRole("dialog")).toBeInTheDocument();
        expect(await screen.findByText("1ms487us")).toBeInTheDocument();
        expect(screen.getByText("timeout")).toBeInTheDocument();
        expect(screen.getByText("Pinged: 2")).toBeInTheDocument();
        expect(screen.getByText("OK: 1")).toBeInTheDocument();
        expect(screen.getByText("Timeout: 1")).toBeInTheDocument();
        expect(screen.getByText("LOSS: 50.00%")).toBeInTheDocument();
        await waitFor(() => expect(pingCalls()).toHaveLength(1));
        expect(pingCalls()[0][0].url).toBe("/client-ping/client-1?ip=10.0.0.8");
        expect(routerCalls()).toHaveLength(1);

        await user.click(screen.getByRole("button", { name: "Ping again" }));
        await waitFor(() => expect(pingCalls()).toHaveLength(2));

        await user.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

        view.rerender(
            <QueryClientProvider client={queryClient}>
                <ClientIpPingButton clientId="client-1" />
                <ClientRouterInfo client={client} />
            </QueryClientProvider>
        );

        expect(await screen.findByRole("button", { name: "Ping on this ip" })).toBeEnabled();
        expect(routerCalls()).toHaveLength(1);
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «uses a provided IP without fetching router information»।
    it("Client router info: uses a provided IP without fetching router information", async () => {
        useFetch.mockImplementation(async ({ url }: { url: string }) => {
            if (url.includes("client-ping")) {
                return reachablePing();
            }

            return { success: true, data: { ip_address: "10.9.9.9" } };
        });
        const open = vi.spyOn(window, "open").mockImplementation(() => null);
        const user = userEvent.setup();

        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientIpPingButton clientId="client-1" ipAddress="10.0.0.8" buttonVariant="ghost" />
            </QueryClientProvider>
        );

        const pingButton = screen.getByRole("button", { name: "Ping on this ip" });
        const openButton = screen.getByRole("button", { name: "Open http://10.0.0.8:80" });
        expect(pingButton).toBeEnabled();
        expect(pingButton.className).not.toContain("border-input");
        expect(routerCalls()).toHaveLength(0);

        await user.click(pingButton);
        expect(await screen.findByRole("dialog")).toBeInTheDocument();
        await waitFor(() => expect(pingCalls()).toHaveLength(1));
        expect(pingCalls()[0][0].url).toBe("/client-ping/client-1?ip=10.0.0.8");
        expect(routerCalls()).toHaveLength(0);

        await user.click(screen.getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        await user.click(openButton);
        expect(open).toHaveBeenCalledWith("http://10.0.0.8:80", "_blank", "noopener,noreferrer");
        open.mockRestore();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «opens the device address on port 80»।
    it("Client router info: opens the device address on port 80", async () => {
        useFetch.mockResolvedValue({
            success: true,
            data: { ip_address: "10.10.10.102", is_online: true },
        });
        const open = vi.spyOn(window, "open").mockImplementation(() => null);
        const user = userEvent.setup();

        renderPing();

        const openButton = await screen.findByRole("button", { name: "Open http://10.10.10.102:80" });
        await user.click(openButton);

        expect(open).toHaveBeenCalledWith("http://10.10.10.102:80", "_blank", "noopener,noreferrer");
        expect(pingCalls()).toHaveLength(0);
        open.mockRestore();
    });
});

describe("ClientRouterInfo router name", () => {
    beforeEach(() => {
        useFetch.mockReset();
    });

    function renderInfo(routerName: string | null) {
        useFetch.mockImplementation(async ({ url }: { url: string }) =>
            url.includes("client-router-info")
                ? { success: true, data: { ip_address: "10.0.0.8", is_online: true, router_name: "core-mikrotik", client_router: routerName } }
                : { success: true, data: null },
        );
        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientRouterInfo client={client} />
            </QueryClientProvider>,
        );
    }

    // রাউটার তথ্য এলে "শেষ লগআউট" সারির পরে ক্লায়েন্টের নিজের রাউটারের ব্র্যান্ড (যেমন TP-Link) দেখায়, MikroTik-এর নাম নয়; অনলাইন অবস্থা আর সারিতে নেই।
    it("Client router info - client router brand returned: the brand is shown after the last logout row, not the MikroTik name, and online is not a row", async () => {
        renderInfo("TP-Link");

        expect(await screen.findByText("TP-Link")).toBeInTheDocument();
        expect(screen.queryByText("core-mikrotik")).toBeNull();
        const labels = screen
            .getAllByText(/^client\.basic_view\.(is_online|last_logout|router_name)$/)
            .map((node) => node.textContent);
        expect(labels).toEqual(["client.basic_view.last_logout", "client.basic_view.router_name"]);
    });

    // সার্ভার কার্ডের শিরোনামে সংযোগের ধরন (PPPOE) ও সবুজ ওয়াই-ফাই আইকনসহ অনলাইন অবস্থা দেখায় কি না যাচাই করি।
    it("Client connection status: shows the connection type and Online with a green Wi-Fi icon", async () => {
        useFetch.mockImplementation(async ({ url }: { url: string }) =>
            url.includes("client-router-info")
                ? { success: true, data: { ip_address: "10.0.0.8", is_online: true } }
                : { success: true, data: null },
        );
        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientConnectionStatus client={client} />
            </QueryClientProvider>,
        );

        expect(screen.getByText("PPPOE")).toBeInTheDocument();
        const online = await screen.findByLabelText("client.basic_view.is_online: client.basic_view.online");
        expect(online).toHaveTextContent("client.basic_view.online");
        expect(online.querySelector("svg.lucide-wifi")).not.toBeNull();
        expect(online.className).toContain("theme-badge-success");
    });

    // ক্লায়েন্টের রাউটারের ব্র্যান্ড জানা না গেলে সারিতে "—" দেখায়।
    it("Client router info - client router brand unknown: a dash is shown", async () => {
        renderInfo(null);

        // The row is there while loading too (with a placeholder), so wait for its value.
        const label = await screen.findByText("client.basic_view.router_name");
        await waitFor(() => expect(label.parentElement?.textContent).toContain("—"));
    });
});

describe("Client connection status offline", () => {
    // অফলাইন হলে কাটা ওয়াই-ফাই আইকন ও লাল (danger) রঙে "অফলাইন" দেখায় কি না যাচাই করি।
    it("Client connection status: shows Offline with a crossed-out Wi-Fi icon in the danger colour", async () => {
        useFetch.mockReset();
        useFetch.mockImplementation(async ({ url }: { url: string }) =>
            url.includes("client-router-info")
                ? { success: true, data: { ip_address: "10.0.0.8", is_online: false } }
                : { success: true, data: null },
        );
        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientConnectionStatus client={client} />
            </QueryClientProvider>,
        );

        const offline = await screen.findByLabelText("client.basic_view.is_online: client.basic_view.offline");
        expect(offline.querySelector("svg.lucide-wifi-off")).not.toBeNull();
        expect(offline.className).toContain("theme-badge-danger-solid");
    });
});

describe("ClientRouterInfo refresh", () => {
    beforeEach(() => {
        useFetch.mockReset();
        vi.mocked(toast.error).mockClear();
    });

    function renderWithAnswers(answers: unknown[]) {
        let call = 0;
        useFetch.mockImplementation(async ({ url }: { url: string }) => {
            if (!url.includes("client-router-info")) return { success: true, data: null };
            const answer = answers[Math.min(call, answers.length - 1)];
            call += 1;
            return answer;
        });
        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientRouterInfo client={client} />
            </QueryClientProvider>,
        );
    }

    // রিফ্রেশ বোতামে চাপলে মাইক্রোটিক থেকে আবার পড়ে নতুন রাউটার ম্যাক ও রাউটারের ব্র্যান্ড দেখায় কি না যাচাই করি।
    it("Client router info - refresh clicked: reads MikroTik again and shows the new router MAC and brand", async () => {
        renderWithAnswers([
            { success: true, data: { user_mac_address: "AA:AA:AA:00:00:01", client_router: "Tenda" } },
            { success: true, data: { user_mac_address: "BB:BB:BB:00:00:02", client_router: "TP-Link" } },
        ]);
        const user = userEvent.setup();

        expect(await screen.findByText("AA:AA:AA:00:00:01")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "client.basic_view.router_info_refresh" }));

        expect(await screen.findByText("BB:BB:BB:00:00:02")).toBeInTheDocument();
        expect(screen.getByText("TP-Link")).toBeInTheDocument();
        expect(screen.queryByText("Tenda")).toBeNull();
        expect(routerCalls()).toHaveLength(2);
        expect(toast.error).not.toHaveBeenCalled();
    });

    // রিফ্রেশ ব্যর্থ হলে আগের ম্যাক দেখানো থাকে এবং ত্রুটির বার্তা আসে কি না যাচাই করি।
    it("Client router info - refresh fails: keeps the last router MAC and shows an error", async () => {
        renderWithAnswers([
            { success: true, data: { user_mac_address: "AA:AA:AA:00:00:01", client_router: "Tenda" } },
            { success: false, message: "Client is offline" },
        ]);
        const user = userEvent.setup();

        expect(await screen.findByText("AA:AA:AA:00:00:01")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "client.basic_view.router_info_refresh" }));

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith("client.basic_view.router_info_refresh_failed"));
        expect(screen.getByText("AA:AA:AA:00:00:01")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "client.basic_view.router_info_refresh" })).toBeEnabled();
    });
});
