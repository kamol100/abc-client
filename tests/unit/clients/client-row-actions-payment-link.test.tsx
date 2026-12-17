import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Row } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import ClientRowActions from "@/components/clients/client-row-actions";
import type { ClientRow } from "@/components/clients/client-type";

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({ hasPermission: (name: string) => name === "clients.payment-link" }),
    useProfile: () => ({ profile: { reseller: null } }),
    useSettings: () => ({ settings: {} }),
}));

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));

vi.mock("@/components/clients/client-lock-dialog", () => ({
    default: () => null,
    useCanLockClients: () => false,
}));

vi.mock("@/components/clients/view-mode/use-client-view-opening", () => ({
    useClientViewOpening: () => false,
}));

vi.mock("@/components/clients/view-mode/client-view-link", () => ({ default: () => null }));

const dueBill = { uuid: "bill-1", after_discount_amount: 500, amount_paid: 200 };

function renderRow(invoiceDue: unknown[]) {
    const client = { id: "client-uuid", name: "Rahim", invoiceDue } as unknown as ClientRow;
    render(<ClientRowActions row={{ original: client } as Row<ClientRow>} />);
}

async function menuItems() {
    const user = userEvent.setup();
    await user.click(screen.getByRole("button"));
    return screen.queryAllByRole("menuitem").map((item) => item.textContent);
}

describe("ClientRowActions payment link", () => {
    // বকেয়া থাকা ক্লায়েন্টের সারির মেনুতে "পেমেন্ট লিংক" দেখা যায় কি না যাচাই করি।
    it("Client row menu with a due: Payment link is offered", async () => {
        renderRow([dueBill]);

        expect(await menuItems()).toContain("client.actions.payment_link");
    });

    // কোনো বকেয়া না থাকলে (সব বিল পরিশোধিত) সারির মেনুতে "পেমেন্ট লিংক" দেখা যায় না কি না যাচাই করি।
    it("Client row menu with nothing due: Payment link is not offered", async () => {
        renderRow([{ ...dueBill, amount_paid: 500 }]);

        expect(screen.queryByRole("button")).toBeNull();
        renderRow([]);
        expect(screen.queryByRole("button")).toBeNull();
    });
});
