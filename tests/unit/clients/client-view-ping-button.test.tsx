import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientView from "@/components/clients/client-view";

const useFetch = vi.hoisted(() => vi.fn());

vi.mock("@/app/actions", () => ({
    useFetch,
}));

// Only what the test decides is replaced; everything else is the real provider module, so the view
// reads its defaults (long page, icon buttons, pins in the browser) exactly as it does without a provider.
vi.mock("@/context/app-provider", async (original) => ({
    ...(await original<typeof import("@/context/app-provider")>()),
    usePermissions: () => ({
        hasPermission: () => true,
    }),
    useProfile: () => ({
        profile: {},
    }),
    useSettings: () => ({
        settings: { roles: ["Admin"] },
    }),
}));

vi.mock("@/components/clients/client-speed-widget", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/client-history", () => ({
    default: () => null,
}));

vi.mock("@/components/products/client-product-table", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/client-onu-section", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/client-session-reset-dialog", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/client-change-package-dialog", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/client-switch-dialog", () => ({
    default: ({ open }: { open: boolean }) => (open ? <div>client.switch_reseller.title</div> : null),
}));

vi.mock("@/components/clients/client-add-map-dialog", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/client-sms", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/client-ticket", () => ({
    default: () => null,
}));

vi.mock("@/components/invoices/invoice-table", () => ({
    default: () => null,
}));

vi.mock("@/components/invoices/bulk-invoice-pay-dialog", () => ({
    default: () => null,
}));

vi.mock("@/components/payments/payment-table", () => ({
    default: () => null,
}));

vi.mock("@/components/tickets/ticket-table", () => ({
    default: () => null,
}));

vi.mock("react-toastify", () => ({
    toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => {
            if (key === "client.basic_view.ping") return "Ping on this ip";
            if (key === "client.basic_view.ping_unavailable") return "ip not found";
            return key;
        },
    }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe("ClientView ping button placement", () => {
    beforeEach(() => {
        useFetch.mockReset();
        useFetch.mockImplementation(async ({ url }: { url: string }) => {
            if (url.includes("client-router-info")) {
                return { success: true, data: { ip_address: "10.0.0.8", is_online: true } };
            }

            if (url.includes("clients/")) {
                return {
                    success: true,
                    data: { id: "client-1", name: "Kamal", phone: "01700000000", status: 1 },
                };
            }

            return { success: true, data: {} };
        });
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «places the ping button after the SMS button»।
    it("Client view ping button: places the ping button after the SMS button", async () => {
        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientView clientId="client-1" />
            </QueryClientProvider>
        );

        const editButton = await screen.findByRole("button", { name: "client.actions.edit" });
        const switchButton = screen.getByRole("button", { name: "client.actions.client_switch" });
        expect(editButton.compareDocumentPosition(switchButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const packageButton = screen.getByRole("button", { name: "client.actions.change_package" });
        const mapButton = screen.getByRole("button", { name: "client.actions.add_map" });
        // The SMS history list has its own "send" button; this is the one in the header.
        const header = within(screen.getByTestId("client-view-actions"));
        const smsButton = header.getByRole("button", { name: "client.actions.sms" });
        expect(packageButton.compareDocumentPosition(mapButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const lockButton = screen.getByRole("button", { name: "client.actions.lock" });
        await waitFor(() => {
            expect(screen.getByRole("button", { name: "Ping on this ip" })).toBeEnabled();
        });
        const pingButton = screen.getByRole("button", { name: "Ping on this ip" });
        expect(smsButton.compareDocumentPosition(lockButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(lockButton.compareDocumentPosition(pingButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getAllByRole("button", { name: "Ping on this ip" })).toHaveLength(1);

        await waitFor(() => {
            const routerCalls = useFetch.mock.calls.filter((call) => String(call[0]?.url).includes("client-router-info"));
            expect(routerCalls).toHaveLength(1);
        });
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «opens the lock confirmation from the lock button»।
    it("Client view ping button: opens the lock confirmation from the lock button", async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientView clientId="client-1" />
            </QueryClientProvider>
        );

        await user.click(await screen.findByRole("button", { name: "client.actions.lock" }));
        expect(await screen.findByText("client.lock.confirm_lock")).toBeInTheDocument();
    });

    // ক্লায়েন্টের তথ্য ও নিয়ন্ত্রণ যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «opens the reseller switch dialog from the icon after edit»।
    it("Client view ping button: opens the reseller switch dialog from the icon after edit", async () => {
        const user = userEvent.setup();
        render(
            <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
                <ClientView clientId="client-1" />
            </QueryClientProvider>
        );

        await user.click(await screen.findByRole("button", { name: "client.actions.client_switch" }));
        expect(await screen.findByText("client.switch_reseller.title")).toBeInTheDocument();
    });
});
