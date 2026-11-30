import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientTicketView from "@/components/client-area/tickets/client-ticket-view";
import type { TicketMessage, TicketRow } from "@/components/tickets/ticket-type";

const state = vi.hoisted(() => ({
    ticket: null as unknown,
    messages: [] as unknown[],
    urls: [] as string[],
    sent: [] as { url: string; payload: unknown }[],
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("next/link", () => ({
    default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
        <a href={href} className={className}>{children}</a>
    ),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: ({ url }: { url: string }) => {
        state.urls.push(url);
        return url.endsWith("/messages")
            ? { data: { success: true, data: state.messages }, isLoading: false }
            : { data: { success: true, data: state.ticket }, isLoading: false };
    },
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: ({ url }: { url: string }) => ({
        mutateAsync: (payload: unknown) => {
            state.sent.push({ url, payload });
            return Promise.resolve({});
        },
        isPending: false,
    }),
}));

const ticket = (overrides: Partial<TicketRow> = {}): TicketRow => ({
    id: 42,
    ticket_code: "TKT-0042",
    message: "My internet is down.",
    priority: "high",
    status: "open",
    client: { id: 5, uuid: "client-uuid", name: "Rahim Uddin" },
    subject: { id: 1, name: "No internet" },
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

describe("Client ticket view", () => {
    beforeEach(() => {
        state.ticket = ticket();
        state.urls = [];
        state.sent = [];
        state.messages = [
            message({ id: 2, message: "Thank you.", client: { id: 5, name: "Rahim Uddin" } }),
            message({ id: 1, message: "A technician is on the way.", staff: { id: 8, name: "Sumon Kabir" } }),
        ];
    });

    // গ্রাহকের পেজেও কথোপকথন পুরনো থেকে নতুন ক্রমে, গ্রাহকের নিজের API থেকে দেখায় কি না দেখি।
    it("Client ticket view: show the conversation oldest first from the client's own API", () => {
        render(<QueryClientProvider client={new QueryClient()}><ClientTicketView ticketId="42" /></QueryClientProvider>);

        expect(state.urls).toContain("client-tickets/42");
        expect(state.urls).toContain("client-tickets/42/messages");
        const text = screen.getByRole("region", { name: "ticket.conversation" }).textContent ?? "";
        const order = ["My internet is down.", "A technician is on the way.", "Thank you."].map((line) => text.indexOf(line));
        expect(order.every((index) => index >= 0)).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
    });

    // পাশে টিকিটের তথ্য দেখায়, কিন্তু স্টাফের নিয়ন্ত্রণ (স্ট্যাটাস বদল, ক্লায়েন্ট কার্ড) থাকে না।
    it("Client ticket view: show the ticket details beside it, with no staff controls", () => {
        render(<QueryClientProvider client={new QueryClient()}><ClientTicketView ticketId="42" /></QueryClientProvider>);

        const details = screen.getByRole("complementary");
        expect(within(details).getByText("Sumon Kabir")).toBeInTheDocument();
        expect(within(details).getByText("ticket.priority.high")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /ticket\.call/ })).not.toBeInTheDocument();
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: /ticket\.reply\.send/ })).toBeInTheDocument();
    });

    // গ্রাহক Enter চাপলে উত্তর গ্রাহকের API-তে যায়।
    it("Client ticket view: send the reply with Enter through the client's API", async () => {
        const user = userEvent.setup();
        render(<QueryClientProvider client={new QueryClient()}><ClientTicketView ticketId="42" /></QueryClientProvider>);

        await user.type(screen.getByRole("textbox", { name: /ticket\.reply\.title/ }), "Still down{Enter}");

        await waitFor(() => expect(state.sent).toEqual([{ url: "client-tickets/42/messages", payload: { message: "Still down" } }]));
    });

    // সমাধান বা বন্ধ টিকিটে উত্তর বক্সের বদলে নোট দেখায়।
    it("Client ticket view: replace the reply box with a note once the ticket is resolved or closed", () => {
        state.ticket = ticket({ status: "resolved" });
        render(<QueryClientProvider client={new QueryClient()}><ClientTicketView ticketId="42" /></QueryClientProvider>);

        expect(screen.queryByRole("button", { name: /ticket\.reply\.send/ })).not.toBeInTheDocument();
        expect(screen.getByText("ticket.reply.closed")).toBeInTheDocument();
    });
});
