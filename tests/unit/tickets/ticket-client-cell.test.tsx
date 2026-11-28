import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TicketClientCell } from "@/components/tickets/ticket-column";

const permissions = vi.hoisted(() => ({ names: ["clients.show"] }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({
        hasPermission: (name: string) => permissions.names.includes(name),
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: () => ({ data: undefined }),
}));

vi.mock("@/components/tickets/ticket-row-actions", () => ({
    default: () => null,
}));

vi.mock("@/components/clients/view-mode/client-view-link", () => ({
    default: ({ clientId, children }: { clientId: string; children: ReactNode }) => (
        <a href={`/clients/view/${clientId}`}>{children}</a>
    ),
}));

const client = { id: 4, uuid: "client-uuid-1", name: "Rahim Uddin", phone: "01700000000" };

describe("TicketClientCell", () => {
    beforeEach(() => {
        permissions.names = ["clients.show"];
    });

    // ক্লায়েন্ট দেখার অনুমতি থাকলে টিকেট তালিকায় ক্লায়েন্টের নাম ক্লায়েন্ট ভিউ-এর লিংক হয় কি না যাচাই করি।
    it("Ticket list - Client name: links to the client view for staff who can view clients", () => {
        render(<TicketClientCell client={client} />);

        expect(screen.getByRole("link", { name: "Rahim Uddin" }).getAttribute("href")).toBe("/clients/view/client-uuid-1");
        expect(screen.getByText("01700000000")).toBeTruthy();
    });

    // ক্লায়েন্ট দেখার অনুমতি না থাকলে নাম সাধারণ লেখা হিসেবে থাকে, লিংক হয় না — তা যাচাই করি।
    it("Ticket list - Client name: stays plain text for staff who cannot view clients", () => {
        permissions.names = [];

        render(<TicketClientCell client={client} />);

        expect(screen.queryByRole("link")).toBeNull();
        expect(screen.getByText("Rahim Uddin")).toBeTruthy();
    });

    // ক্লায়েন্টের uuid না এলে নাম সাধারণ লেখা হিসেবে থাকে কি না যাচাই করি।
    it("Ticket list - Client name: stays plain text when the client has no uuid", () => {
        render(<TicketClientCell client={{ id: 4, name: "Rahim Uddin" }} />);

        expect(screen.queryByRole("link")).toBeNull();
        expect(screen.getByText("Rahim Uddin")).toBeTruthy();
    });
});
