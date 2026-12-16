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

/** "Rasel, Karim +1": the first two names, then how many more. */
export function assigneeLabel(assignees: StaffChoice[], emptyLabel: string): string {
    if (assignees.length === 0) return emptyLabel;
    const shown = assignees.slice(0, 2).map((staff) => staff.name).join(", ");
    return assignees.length > 2 ? `${shown} +${assignees.length - 2}` : shown;
}
