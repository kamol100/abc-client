import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TicketColumns } from "@/components/tickets/ticket-column";
import { TicketRow } from "@/components/tickets/ticket-type";

const permissions = vi.hoisted(() => ({
    names: ["tickets.status.update", "tickets.assignee.update"],
}));
const mutate = vi.fn();
const useApiMutationMock = vi.fn((_options: unknown) => ({ mutate, isPending: false }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock("@/context/app-provider", () => ({
    usePermissions: () => ({
        hasPermission: (name: string) => permissions.names.includes(name),
    }),
}));

vi.mock("@/hooks/use-api-mutation", () => ({
    default: (options: unknown) => useApiMutationMock(options),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: () => ({
        data: {
            data: [
                { id: 7, name: "Mina" },
                { id: 9, name: "Rafi" },
            ],
        },
    }),
}));

vi.mock("@/components/tickets/ticket-row-actions", () => ({
    default: () => null,
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
    // A "close menu" button stands in for clicking outside the menu.
    DropdownMenu: ({ children, onOpenChange }: { children: ReactNode; onOpenChange?: (open: boolean) => void }) => (
        <div>
            {children}
            {onOpenChange && (
                <button type="button" onClick={() => onOpenChange(false)}>close menu</button>
            )}
        </div>
    ),
    DropdownMenuTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DropdownMenuContent: ({ children }: { children: ReactNode }) => <div role="menu">{children}</div>,
    DropdownMenuLabel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    DropdownMenuSeparator: () => <hr />,
    DropdownMenuItem: ({
        children,
        onSelect,
        "aria-checked": checked,
    }: {
        children: ReactNode;
        onSelect?: (event: { preventDefault: () => void }) => void;
        "aria-checked"?: boolean;
    }) => (
        <button type="button" role="menuitem" aria-checked={checked} onClick={() => onSelect?.({ preventDefault: () => {} })}>
            {children}
        </button>
    ),
    DropdownMenuCheckboxItem: ({
        children,
        checked,
        onCheckedChange,
    }: {
        children: ReactNode;
        checked?: boolean;
        onCheckedChange?: (checked: boolean) => void;
    }) => (
        <button type="button" role="menuitemcheckbox" aria-checked={checked} onClick={() => onCheckedChange?.(!checked)}>
            {children}
        </button>
    ),
}));

const ticket = {
    id: "ticket-uuid",
    ticket_code: "TKT-1042",
    message: "Fiber outage",
    priority: "medium",
    status: "in_progress",
    staff: { id: 4, name: "Nila" },
} as unknown as TicketRow;

const renderCell = (accessorKey: string, row: TicketRow = ticket) => {
    const column = TicketColumns.find((item) => "accessorKey" in item && item.accessorKey === accessorKey);
    const cell = column?.cell;
    if (typeof cell !== "function") throw new Error(`${accessorKey} cell missing`);

    return render(cell({ row: { original: row } } as never) as ReactElement);
};

describe("ticket status column", () => {
    beforeEach(() => {
        permissions.names = ["tickets.status.update", "tickets.assignee.update"];
        mutate.mockClear();
        useApiMutationMock.mockClear();
    });

    // টিকিটের স্ট্যাটাস ও দায়িত্ব যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps status and assignee columns visible»।
    it("Ticket status select: keeps status and assignee columns visible", () => {
        const status = TicketColumns.find((item) => "accessorKey" in item && item.accessorKey === "status");
        const assignee = TicketColumns.find((item) => "accessorKey" in item && item.accessorKey === "staff");

        expect(status?.enableHiding).toBe(false);
        expect(assignee?.enableHiding).toBe(false);
    });

    // টিকিটের স্ট্যাটাস ও দায়িত্ব যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the current status on a button and lists every status»।
    it("Ticket status select: shows the current status on a button and lists every status", () => {
        const view = renderCell("status");
        const button = view.getByRole("button", { name: "ticket.status.change: ticket.status.in_progress" });

        expect(button).toHaveTextContent("ticket.status.in_progress");
        expect(button.querySelector("svg")).toBeInTheDocument();
        expect(view.getByRole("menuitem", { name: "ticket.status.open" })).toHaveAttribute("aria-checked", "false");
        expect(view.getByRole("menuitem", { name: "ticket.status.in_progress" })).toHaveAttribute("aria-checked", "true");
        expect(view.getByRole("menuitem", { name: "ticket.status.resolved" })).toBeInTheDocument();
        expect(view.getByRole("menuitem", { name: "ticket.status.closed" })).toBeInTheDocument();
    });

    // টিকিটের স্ট্যাটাস ও দায়িত্ব যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «saves the status chosen from the menu»।
    it("Ticket status select: saves the status chosen from the menu", () => {
        const view = renderCell("status");

        fireEvent.click(view.getByRole("menuitem", { name: "ticket.status.resolved" }));

        expect(useApiMutationMock).toHaveBeenCalledWith(expect.objectContaining({
            url: "/ticket-status/ticket-uuid",
            method: "PUT",
            invalidateKeys: "tickets,ticket",
            successMessage: "ticket.status.updated",
        }));
        expect(mutate).toHaveBeenCalledWith({ status: "resolved" });
        expect(view.getByRole("button", { name: "ticket.status.change: ticket.status.resolved" })).toBeInTheDocument();
        expect(view.getByRole("menuitem", { name: "ticket.status.resolved" })).toHaveAttribute("aria-checked", "true");
        expect(view.getByRole("menuitem", { name: "ticket.status.in_progress" })).toHaveAttribute("aria-checked", "false");
    });

    // টিকিটের স্ট্যাটাস ও দায়িত্ব যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps a badge when the user cannot change status»।
    it("Ticket status select: keeps a badge when the user cannot change status", () => {
        permissions.names = [];

        const view = renderCell("status");

        expect(view.queryByRole("button")).not.toBeInTheDocument();
        expect(view.getByText("ticket.status.in_progress")).toBeInTheDocument();
        expect(mutate).not.toHaveBeenCalled();
    });
});

describe("ticket assignee column", () => {
    beforeEach(() => {
        permissions.names = ["tickets.status.update", "tickets.assignee.update"];
        mutate.mockClear();
        useApiMutationMock.mockClear();
    });

    // অ্যাসাইনি কলামে বর্তমান অ্যাসাইনি টিক দেওয়া অবস্থায় এবং বাকি স্টাফ টিক ছাড়া চেকবক্স হিসেবে দেখা যায় কিনা যাচাই করি।
    it("Ticket assignee select: shows the assignee with a user icon and every staff member as a checkbox", () => {
        const view = renderCell("staff");
        const button = view.getByRole("button", { name: "ticket.assigned_to.change: Nila" });

        expect(button).toHaveTextContent("Nila");
        expect(button.querySelector("svg")).toBeInTheDocument();
        expect(view.getByRole("menuitemcheckbox", { name: "Nila" })).toHaveAttribute("aria-checked", "true");
        expect(view.getByRole("menuitemcheckbox", { name: "Mina" })).toHaveAttribute("aria-checked", "false");
        expect(view.getByRole("menuitemcheckbox", { name: "Rafi" })).toHaveAttribute("aria-checked", "false");
        expect(view.getByRole("menuitem", { name: "ticket.assigned_to.clear" })).toBeInTheDocument();
    });

    // একাধিক স্টাফ টিক দিয়ে মেনু বন্ধ করলে একবারেই সবার তালিকা (প্রথমজন আগে) সেভ হয় কিনা যাচাই করি।
    it("Ticket assignee select: saves every ticked staff member once, when the menu closes", () => {
        const view = renderCell("staff");

        expect(useApiMutationMock).toHaveBeenCalledWith(expect.objectContaining({
            url: "/ticket-assignee/ticket-uuid",
            method: "PUT",
            invalidateKeys: "tickets,ticket",
            successMessage: "ticket.assigned_to.updated",
        }));

        fireEvent.click(view.getByRole("menuitemcheckbox", { name: "Rafi" }));
        fireEvent.click(view.getByRole("menuitemcheckbox", { name: "Mina" }));
        expect(mutate).not.toHaveBeenCalled();

        fireEvent.click(view.getByRole("button", { name: "close menu" }));

        expect(mutate).toHaveBeenCalledTimes(1);
        expect(mutate).toHaveBeenCalledWith({ assigned_to_ids: [4, 9, 7] });
        expect(view.getByRole("button", { name: "ticket.assigned_to.change: Nila, Rafi, Mina" })).toHaveTextContent("Nila, Rafi+1");
    });

    // কিছু না বদলে মেনু বন্ধ করলে কোনো রিকোয়েস্ট যায় না কিনা যাচাই করি।
    it("Ticket assignee select: saves nothing when the menu closes unchanged", () => {
        const view = renderCell("staff");

        fireEvent.click(view.getByRole("button", { name: "close menu" }));

        expect(mutate).not.toHaveBeenCalled();
    });

    // "সব অ্যাসাইনি সরান" চাপলে খালি তালিকা সেভ হয় এবং টিকিট অ্যাসাইন-না-করা দেখায় কিনা যাচাই করি।
    it("Ticket assignee select: removing all assignees saves an empty list and shows Not assigned", () => {
        const view = renderCell("staff");

        fireEvent.click(view.getByRole("menuitem", { name: "ticket.assigned_to.clear" }));
        fireEvent.click(view.getByRole("button", { name: "close menu" }));

        expect(mutate).toHaveBeenCalledWith({ assigned_to_ids: [] });
        expect(view.getByRole("button", { name: "ticket.assigned_to.change: ticket.not_assigned" })).toBeInTheDocument();
    });

    // অনুমতি না থাকলে মেনু ছাড়া সব অ্যাসাইনির নাম (দুইজন, তারপর +সংখ্যা) দেখা যায় কিনা যাচাই করি।
    it("Ticket assignee select: shows the assignee names without a menu when the user cannot assign", () => {
        permissions.names = [];

        const view = renderCell("staff", {
            ...ticket,
            assignees: [{ id: 4, name: "Nila" }, { id: 7, name: "Mina" }, { id: 9, name: "Rafi" }],
        } as TicketRow);

        expect(view.container.querySelector("svg")).toBeInTheDocument();
        expect(view.getByText("Nila, Mina")).toBeInTheDocument();
        expect(view.getByText("+1")).toBeInTheDocument();
        expect(view.getByTitle("Nila, Mina, Rafi")).toBeInTheDocument();
        expect(view.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.queryByRole("menuitemcheckbox")).not.toBeInTheDocument();
        expect(mutate).not.toHaveBeenCalled();
    });
});
