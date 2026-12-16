import type { TicketRow } from "@/components/tickets/ticket-type";

export type StaffChoice = {
    id: number;
    name: string;
};

export function toStaffChoice(value: { id?: unknown; name?: unknown } | null | undefined): StaffChoice | null {
    if (!value || typeof value.name !== "string") return null;
    const id = Number(value.id);
    if (!Number.isInteger(id)) return null;
    return { id, name: value.name };
}

/** The ticket's assignees, first assigned first. An older API sends only `staff`. */
export function ticketAssignees(ticket: Pick<TicketRow, "assignees" | "staff">): StaffChoice[] {
    const rows = Array.isArray(ticket.assignees) ? ticket.assignees : ticket.staff ? [ticket.staff] : [];
    return rows.map(toStaffChoice).filter((choice): choice is StaffChoice => choice !== null);
}

/**
 * "Rasel, Karim" and 1 more: the first two names, then how many more. The count is apart
 * from the names so a narrow cell can cut the names short and still show "+1".
 */
export function assigneeLabel(assignees: StaffChoice[], emptyLabel: string): { names: string; more: number } {
    if (assignees.length === 0) return { names: emptyLabel, more: 0 };
    return {
        names: assignees.slice(0, 2).map((staff) => staff.name).join(", "),
        more: Math.max(assignees.length - 2, 0),
    };
}
