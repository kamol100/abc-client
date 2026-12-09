import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TicketView from "@/components/tickets/ticket-view";
import type { TicketMessage, TicketRow } from "@/components/tickets/ticket-type";
import { ApiRequestError } from "@/lib/api/api-request-error";

const state = vi.hoisted(() => ({
    permissions: new Set<string>(["tickets.access", "tickets.reply", "tickets.status.update", "clients.show"]),
    ticket: null as unknown,
    ticketError: null as unknown,
    messages: [] as unknown[],
    calls: [] as { url: string; payload: unknown }[],
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("next/link", () => ({
    default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
        <a href={href} className={className}>{children}</a>
    ),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => state.permissions.has(name) }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: ({ url }: { url: string }) =>
        url.endsWith("/messages")
            ? { data: { success: true, data: state.messages }, isLoading: false }
            : { data: { success: true, data: state.ticket }, isLoading: false, error: state.ticketError },
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: ({ url }: { url: string }) => {
        const send = (payload: unknown) => {
            state.calls.push({ url, payload });
            return Promise.resolve({});
        };
        return { mutate: send, mutateAsync: send, isPending: false };
    },
}));

vi.mock("@/components/tickets/ticket-column", () => ({
    TicketStatusSelect: ({ ticket }: { ticket: TicketRow }) => <span>status:{ticket.status}</span>,
    TicketAssigneeSelect: ({ ticket }: { ticket: TicketRow }) => <span>assignee:{ticket.staff?.name ?? "none"}</span>,
}));

vi.mock("@/components/clients/view-mode/client-view-link", () => ({
    default: ({ clientId, children, className }: { clientId: string; children: ReactNode; className?: string }) => (
        <a href={`/clients/${clientId}`} className={className}>{children}</a>
    ),
}));

// The checkbox (Radix) measures itself; jsdom has no ResizeObserver.
class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

const ticket = (overrides: Partial<TicketRow> = {}): TicketRow => ({
    id: 42,
    ticket_code: "TKT-0042",
    message: "My internet is down.",
    priority: "high",
    status: "in_progress",
    client: { id: 5, uuid: "client-uuid", name: "Rahim Uddin", phone: "01822556677", current_address: "Mirpur 10" },
    subject: { id: 1, name: "No internet" },
    tag: [{ id: 3, name: "Fibre" }],
    staff: { id: 8, name: "Sumon Kabir" },
    created_at: "2026-11-30T09:12:00.000000Z",
    updated_at: "2026-11-30T10:05:00.000000Z",
    ...overrides,
});

const message = (overrides: Partial<TicketMessage>): TicketMessage => ({
    id: 1,
    message: "",
    created_at: "2026-11-30T09:40:00.000000Z",
    ...overrides,
});

describe("Ticket view", () => {
    beforeEach(() => {
        state.permissions = new Set(["tickets.access", "tickets.reply", "tickets.status.update", "clients.show"]);
        state.ticket = ticket();
        state.ticketError = null;
        state.calls = [];
        // Newest first, as the API sends them.
        state.messages = [
            message({ id: 3, message: "Thank you.", client: { id: 5, name: "Rahim Uddin" } }),
            message({ id: 2, message: "Staff only: fibre cut.", staff: { id: 8, name: "Sumon Kabir" }, is_internal: true }),
            message({ id: 1, message: "A technician is on the way.", staff: { id: 8, name: "Sumon Kabir" } }),
        ];
    });

    // প্রথম বার্তা আর সব উত্তর পুরনো থেকে নতুন ক্রমে কথোপকথন হিসেবে দেখায় কি না দেখি।
    it("Ticket view: show the opening message and every reply oldest first, with staff-only notes marked", () => {
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        const conversation = screen.getByRole("region", { name: "ticket.conversation" });
        const text = conversation.textContent ?? "";
        const order = ["My internet is down.", "A technician is on the way.", "Staff only: fibre cut.", "Thank you."].map(
            (line) => text.indexOf(line),
        );
        expect(order.every((index) => index >= 0)).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
        expect(within(conversation).getAllByText("ticket.internal_note")).toHaveLength(1);
    });

    // পাশে স্ট্যাটাস, দায়িত্বপ্রাপ্ত স্টাফ, ট্যাগ আর ক্লায়েন্ট কার্ড (কল ও ক্লায়েন্ট দেখুন) দেখায় কি না দেখি।
    it("Ticket view: show the details and the client card with call and open client links", () => {
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        expect(screen.getByText("status:in_progress")).toBeInTheDocument();
        expect(screen.getByText("assignee:Sumon Kabir")).toBeInTheDocument();
        expect(screen.getByText("Fibre")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /ticket\.call/ })).toHaveAttribute("href", "tel:01822556677");
        expect(screen.getByRole("link", { name: /ticket\.open_client/ })).toHaveAttribute("href", "/clients/client-uuid");
    });

    // ক্লায়েন্ট দেখার পারমিশন না থাকলে "ক্লায়েন্ট দেখুন" লিংক থাকে না।
    it("Ticket view: hide the open client link without the clients.show permission", () => {
        state.permissions.delete("clients.show");
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        expect(screen.queryByRole("link", { name: /ticket\.open_client/ })).not.toBeInTheDocument();
    });

    // "পাঠানোর পর সমাধান" চেক করলে উত্তর পাঠিয়ে টিকিটটি resolved করা হয় কি না দেখি।
    it("Ticket view: send the reply and then mark the ticket resolved when the box is ticked", async () => {
        const user = userEvent.setup();
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        await user.type(screen.getByRole("textbox", { name: /ticket\.reply\.title/ }), "Fixed now.");
        await user.click(screen.getByRole("checkbox"));
        await user.click(screen.getByRole("button", { name: /ticket\.reply\.send/ }));

        await waitFor(() => expect(state.calls).toHaveLength(2));
        expect(state.calls).toEqual([
            { url: "tickets/42/messages", payload: { message: "Fixed now." } },
            { url: "/ticket-status/42", payload: { status: "resolved" } },
        ]);
    });

    // Enter চাপলে উত্তর যায়, Shift + Enter চাপলে শুধু নতুন লাইন হয়।
    it("Ticket view: send the reply with Enter and add a new line with Shift + Enter", async () => {
        const user = userEvent.setup();
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);
        const box = screen.getByRole("textbox", { name: /ticket\.reply\.title/ });

        await user.type(box, "Line one{Shift>}{Enter}{/Shift}Line two");
        expect(state.calls).toHaveLength(0);
        expect(box).toHaveValue("Line one\nLine two");

        await user.type(box, "{Enter}");
        await waitFor(() => expect(state.calls).toHaveLength(1));
        expect(state.calls[0]).toEqual({ url: "tickets/42/messages", payload: { message: "Line one\nLine two" } });
    });

    // খালি বক্সে Enter চাপলে কিছু পাঠানো হয় না।
    it("Ticket view: send nothing when Enter is pressed in an empty reply box", async () => {
        const user = userEvent.setup();
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        await user.type(screen.getByRole("textbox", { name: /ticket\.reply\.title/ }), "{Enter}");

        expect(state.calls).toHaveLength(0);
    });

    // পেজ খুললে কথোপকথন সবচেয়ে নতুন বার্তায় স্ক্রল হয়, আর উত্তর বক্স কথোপকথনের নিচে আলাদা থাকে।
    it("Ticket view: open the conversation at the newest message, with the reply box pinned below it", () => {
        const height = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(900);
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        const conversation = screen.getByRole("region", { name: "ticket.conversation" });
        const [thread, form] = Array.from(conversation.children) as HTMLElement[];
        expect(thread.scrollTop).toBe(900);
        expect(thread.className).toContain("overflow-y-auto");
        expect(form.tagName).toBe("FORM");
        expect(form.className).toContain("shrink-0");
        height.mockRestore();
    });

    // উত্তরের ছবি কথোপকথনে ছোট ছবি হিসেবে দেখায় এবং স্টাফের প্রক্সি ঠিকানা থেকে আসে।
    it("Ticket view: show reply images as thumbnails served through the staff image proxy", () => {
        state.messages = [
            message({
                id: 4,
                message: "",
                client: { id: 5, name: "Rahim Uddin" },
                attachments: [{ id: "att-1", mime: "image/jpeg", name: "router.jpg" }],
            }),
        ];
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        const image = screen.getByRole("img", { name: "router.jpg" });
        expect(image).toHaveAttribute("src", "/api/ticket-attachments/staff/att-1");
        expect(screen.getByRole("link", { name: /ticket\.reply\.images\.open/ })).toHaveAttribute("href", "/api/ticket-attachments/staff/att-1");
    });

    // ছবি বাছাই করলে প্রিভিউ দেখায়, আর পাঠালে ছবিসহ উত্তর প্রক্সির মাধ্যমে যায়।
    it("Ticket view: preview picked images and send them with the reply through the reply proxy", async () => {
        const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));
        vi.stubGlobal("fetch", fetchMock);
        vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:preview", revokeObjectURL: () => {} }));
        const user = userEvent.setup();
        const { container } = render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        const input = container.querySelector('input[type="file"]') as HTMLInputElement;
        await user.upload(input, new File(["x"], "router.png", { type: "image/png" }));
        expect(await screen.findByRole("img", { name: "router.png" })).toHaveAttribute("src", "blob:preview");

        await user.click(screen.getByRole("button", { name: /ticket\.reply\.send/ }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe("/api/ticket-replies/staff/42");
        const body = init.body as FormData;
        expect(body.getAll("images[]")).toHaveLength(1);
        expect(body.get("message")).toBeNull();
        expect(state.calls).toHaveLength(0);
        vi.unstubAllGlobals();
        vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    });

    // টিকিট আগেই resolved হলে বা স্ট্যাটাস পারমিশন না থাকলে চেকবক্স দেখায় না।
    it("Ticket view: offer no resolve box when the ticket is already resolved or the user may not change status", () => {
        state.ticket = ticket({ status: "resolved" });
        const { unmount } = render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
        unmount();

        state.ticket = ticket();
        state.permissions.delete("tickets.status.update");
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    });
    // টিকিট অন্য স্টাফকে অ্যাসাইন করা থাকলে (API 404) ফাঁকা পাতার বদলে "দেখা যাচ্ছে না" বার্তা ও তালিকায় ফেরার লিংক দেখায় কি না দেখি।
    it("Ticket view: show a not available message with a link back to the list when the API answers 404", () => {
        // The old ticket is still cached after assigning it away; the 404 wins.
        state.ticketError = new ApiRequestError("Not Found", 404);
        render(<QueryClientProvider client={new QueryClient()}><TicketView ticketId="42" /></QueryClientProvider>);

        expect(screen.getByRole("heading", { name: "ticket.unavailable.title" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /ticket\.back_to_list/ })).toHaveAttribute("href", "/tickets");
        expect(screen.queryByRole("region", { name: "ticket.conversation" })).not.toBeInTheDocument();
    });
});
