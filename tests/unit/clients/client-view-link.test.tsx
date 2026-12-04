import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import {
    getClientViewOpening,
    setClientViewOpening,
    takeClientViewOpenedInApp,
} from "@/components/clients/view-mode/client-view-overlay-history";
import { useClientViewOpening } from "@/components/clients/view-mode/use-client-view-opening";

const nav = vi.hoisted(() => ({ pathname: "/clients" }));
const settings = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));

vi.mock("next/navigation", () => ({
    usePathname: () => nav.pathname,
}));

const preloadClientView = vi.hoisted(() => vi.fn());

vi.mock("@/components/clients/view-mode/client-view-lazy", () => ({ preloadClientView }));

// Only the hooks the test controls are replaced; the rest is the real provider module.
vi.mock("@/context/app-provider", async (original) => ({
    ...(await original<typeof import("@/context/app-provider")>()),
    useSettings: () => ({ settings: settings.value }),
}));

function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

function renderLink() {
    render(<ClientViewLink clientId="c-1">Kamal</ClientViewLink>, { wrapper: Wrapper });
    return screen.getByRole("link", { name: "Kamal" });
}

/** Fires a click and reports whether the link's navigation was stopped. */
function click(link: HTMLElement, init: MouseEventInit = {}): boolean {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
    fireEvent(link, event);
    return event.defaultPrevented;
}

describe("ClientViewLink", () => {
    let pushState: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        nav.pathname = "/clients";
        window.history.replaceState(null, "", "/clients?page=2");
        takeClientViewOpenedInApp();
        preloadClientView.mockReset();
        act(() => setClientViewOpening(null));
        pushState?.mockRestore();
        pushState = vi.spyOn(window.history, "pushState").mockImplementation(() => undefined);
    });

    // প্রতিটি মোডে লিংকের href পুরো ভিউ পেজ থাকে, যাতে কপি বা নতুন ট্যাবে খোলা আগের মতো কাজ করে কি না যাচাই করি।
    it.each(["modal", "drawer", "page", "new_tab"])("Client view link (%s): points at the full client page", (mode) => {
        settings.value = { client_view_open_mode: mode };
        expect(renderLink()).toHaveAttribute("href", "/clients/view/c-1");
    });

    // "একই পেজ" মোডে সাধারণ লিংকের মতো চলে, কোনো মডাল খোলে না কি না যাচাই করি।
    it("Client view link (same page): a click follows the link in this tab", () => {
        settings.value = { client_view_open_mode: "page" };
        const link = renderLink();

        expect(link).not.toHaveAttribute("target");
        expect(click(link)).toBe(false);
        expect(pushState).not.toHaveBeenCalled();
    });

    // "নতুন ট্যাব" মোডে লিংক নতুন ট্যাবে খোলে এবং নিরাপদ rel থাকে কি না যাচাই করি।
    it("Client view link (new tab): opens in a new tab with noopener", () => {
        settings.value = { client_view_open_mode: "new_tab" };
        const link = renderLink();

        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
        expect(click(link)).toBe(false);
    });

    // মডাল/ড্রয়ার মোডে ক্লিক বর্তমান পেজেই থাকে, সার্ভারে না গিয়ে URL-এ view_client যোগ হয় এবং পেজের প্যারামিটার থাকে কি না যাচাই করি।
    it.each(["modal", "drawer"])(
        "Client view link (%s): a click stays on the page and adds view_client to the URL",
        (mode) => {
            settings.value = { client_view_open_mode: mode };
            const link = renderLink();

            expect(click(link)).toBe(true);
            expect(pushState).toHaveBeenCalledWith(null, "", "/clients?page=2&view_client=c-1");
            expect(takeClientViewOpenedInApp()).toBe(true);
        },
    );

    // Ctrl/Cmd/Shift বা মাঝের বোতামে ক্লিক করলে ব্রাউজারের নিজস্ব আচরণ (নতুন ট্যাব) থাকে কি না যাচাই করি।
    it.each([
        ["Ctrl", { ctrlKey: true }],
        ["Cmd", { metaKey: true }],
        ["Shift", { shiftKey: true }],
        ["middle button", { button: 1 }],
    ])("Client view link (modal): a %s click is left to the browser", (_label, init) => {
        settings.value = { client_view_open_mode: "modal" };
        const link = renderLink();

        expect(click(link, init)).toBe(false);
        expect(pushState).not.toHaveBeenCalled();
    });

    // একই ক্লায়েন্টের পুরো পেজে থাকলে মডাল খোলে না কি না যাচাই করি।
    it("Client view link (modal): on that client's own page a click opens nothing over it", () => {
        settings.value = { client_view_open_mode: "modal" };
        nav.pathname = "/clients/view/c-1";
        const link = renderLink();

        expect(click(link)).toBe(false);
        expect(pushState).not.toHaveBeenCalled();
    });

    // মেনু আইটেমের মতো প্যারেন্টের onClick আগে চলে এবং তারপর মডাল খোলে কি না যাচাই করি।
    it("Client view link (modal): runs the parent's onClick, then opens the view", () => {
        settings.value = { client_view_open_mode: "modal" };
        const onClick = vi.fn();
        render(<ClientViewLink clientId="c-1" onClick={onClick}>Kamal</ClientViewLink>, { wrapper: Wrapper });

        click(screen.getByRole("link", { name: "Kamal" }));

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(pushState).toHaveBeenCalledTimes(1);
    });

    // মডাল/ড্রয়ার মোডে লিংকে হোভার বা ফোকাস করলে ভিউয়ের কোড আগেই লোড শুরু হয়, অন্য মোডে হয় না কি না যাচাই করি।
    it.each([
        ["modal", 2],
        ["drawer", 2],
        ["page", 0],
        ["new_tab", 0],
    ])("Client view link (%s): hover and focus start loading the view's code %i times", (mode, times) => {
        settings.value = { client_view_open_mode: mode };
        const link = renderLink();

        fireEvent.pointerEnter(link);
        fireEvent.focus(link);

        expect(preloadClientView).toHaveBeenCalledTimes(times);
    });

    // মডাল/ড্রয়ার মোডে ক্লিকের পর থেকে ভিউ খোলা পর্যন্ত সেই ক্লায়েন্টের আইকন স্পিনার দেখায় (opening অবস্থা), অন্য ক্লায়েন্টের নয় কি না যাচাই করি।
    it.each(["modal", "drawer"])(
        "Client view link (%s): a click marks that client as opening until the overlay is shown",
        (mode) => {
            settings.value = { client_view_open_mode: mode };
            function Icon({ id }: { id: string }) {
                return <span>{useClientViewOpening(id) ? `spinner ${id}` : `eye ${id}`}</span>;
            }
            render(
                <>
                    <ClientViewLink clientId="c-1">Kamal</ClientViewLink>
                    <Icon id="c-1" />
                    <Icon id="c-2" />
                </>,
                { wrapper: Wrapper },
            );
            const link = screen.getByRole("link", { name: "Kamal" });

            act(() => {
                click(link);
            });

            expect(screen.getByText("spinner c-1")).toBeInTheDocument();
            expect(screen.getByText("eye c-2")).toBeInTheDocument();
            expect(link).toHaveAttribute("aria-busy", "true");

            // The overlay calls this when it is on screen.
            act(() => setClientViewOpening(null));

            expect(screen.getByText("eye c-1")).toBeInTheDocument();
            expect(link).not.toHaveAttribute("aria-busy");
        },
    );

    // একই পেজ বা নতুন ট্যাব মোডে ক্লিকে কোনো স্পিনার অবস্থা শুরু হয় না কি না যাচাই করি।
    it.each(["page", "new_tab"])("Client view link (%s): a click starts no opening state", (mode) => {
        settings.value = { client_view_open_mode: mode };
        click(renderLink());
        expect(getClientViewOpening()).toBeNull();
    });
});

