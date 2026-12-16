"use client";

import ChoiceMenu from "@/components/choice-menu";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import MyBadge from "@/components/my-badge";
import TicketRowActions from "@/components/tickets/ticket-row-actions";
import { assigneeLabel, type StaffChoice, ticketAssignees, toStaffChoice } from "@/components/tickets/ticket-assignees";
import { STATUS_OPTIONS, TicketRow } from "@/components/tickets/ticket-type";
import { Badge } from "@/components/ui/badge";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery from "@/hooks/use-api-query";
import { ColumnDef } from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { ChevronDown, User } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

const priorityVariant = (p: string) => {
    switch (p) {
        case "high": return "destructive";
        case "medium": return "secondary";
        case "low": return "outline";
        default: return "secondary";
    }
};

const statusBadgeType = (status: string) => {
    switch (status) {
        case "open":
        case "in_progress":
        case "resolved":
        case "closed":
            return status;
        default:
            return "open";
    }
};

export function TicketStatusSelect({ ticket }: { ticket: TicketRow }) {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const [status, setStatus] = useState<TicketRow["status"]>(ticket.status);
    const canEdit = hasPermission("tickets.status.update");

    useEffect(() => {
        setStatus(ticket.status);
    }, [ticket.status]);

    const { mutate, isPending } = useApiMutation<unknown, { status: TicketRow["status"] }>({
        url: `/ticket-status/${ticket.id}`,
        method: "PUT",
        // The list and an open ticket page both show it.
        invalidateKeys: "tickets,ticket",
        successMessage: "ticket.status.updated",
        onError: () => setStatus(ticket.status),
    });

    const statusLabel = t(
        STATUS_OPTIONS.find((option) => option.value === status)?.label ?? "ticket.status.open",
    );

    if (!canEdit) {
        return (
            <MyBadge type={statusBadgeType(status)} variant="soft" size="sm">
                {statusLabel}
            </MyBadge>
        );
    }

    const applyStatus = (nextStatus: TicketRow["status"]) => {
        if (nextStatus === status) return;
        setStatus(nextStatus);
        mutate({ status: nextStatus });
    };

    return (
        <ChoiceMenu
            ariaLabel={`${t("ticket.status.change")}: ${statusLabel}`}
            value={status}
            disabled={isPending}
            trigger={(
                <MyBadge type={statusBadgeType(status)} variant="soft" size="sm" loading={isPending}>
                    {statusLabel}
                </MyBadge>
            )}
            options={STATUS_OPTIONS.map((option) => ({
                value: option.value,
                content: (
                    <MyBadge type={option.value} variant="soft" size="sm">
                        {t(option.label)}
                    </MyBadge>
                ),
            }))}
            onSelect={applyStatus}
        />
    );
}

function sameIds(a: number[], b: number[]): boolean {
    return a.length === b.length && a.every((id, index) => id === b[index]);
}

function WithUserIcon({ children, more = 0 }: { children: ReactNode; more?: number }) {
    return (
        <span className="inline-flex min-w-0 items-center gap-2">
            <User aria-hidden className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{children}</span>
            {more > 0 && <span className="shrink-0 text-muted-foreground">+{more}</span>}
        </span>
    );
}

/**
 * The ticket's assignees, and for staff who may change them a menu of checkboxes. Ticking
 * keeps the menu open; the new list is saved once, when the menu closes.
 */
export function TicketAssigneeSelect({ ticket }: { ticket: TicketRow }) {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const canAssign = hasPermission("tickets.assignee.update");
    const saved = useMemo(() => ticketAssignees(ticket), [ticket]);
    const savedIds = useMemo(() => saved.map((staff) => staff.id), [saved]);
    const [selectedIds, setSelectedIds] = useState<number[]>(savedIds);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        setSelectedIds(savedIds);
    }, [savedIds]);

    const { data: staffResponse } = useApiQuery<{ data?: Array<{ id?: unknown; name?: unknown }> }>({
        queryKey: ["dropdown-staffs"],
        url: "dropdown-staffs",
        pagination: false,
        enabled: canAssign,
    });

    const { mutate, isPending } = useApiMutation<unknown, { assigned_to_ids: number[] }>({
        url: `/ticket-assignee/${ticket.id}`,
        method: "PUT",
        // The list and an open ticket page both show it.
        invalidateKeys: "tickets,ticket",
        successMessage: "ticket.assigned_to.updated",
        onError: () => setSelectedIds(savedIds),
    });

    const staffRows = useMemo(() => {
        const rows = Array.isArray(staffResponse?.data) ? staffResponse.data : [];
        const choices = new Map<number, StaffChoice>();
        for (const staff of saved) choices.set(staff.id, staff);
        for (const row of rows) {
            const choice = toStaffChoice(row);
            if (choice) choices.set(choice.id, choice);
        }
        return [...choices.values()];
    }, [staffResponse?.data, saved]);

    const selected = useMemo(() => {
        const byId = new Map(staffRows.map((staff) => [staff.id, staff]));
        return selectedIds.map((id) => byId.get(id)).filter((staff): staff is StaffChoice => staff !== undefined);
    }, [selectedIds, staffRows]);
    const label = assigneeLabel(selected, t("ticket.not_assigned"));
    const fullNames = selected.map((staff) => staff.name).join(", ") || t("ticket.not_assigned");

    if (!canAssign) {
        return (
            <span className="inline-flex h-8 max-w-56 items-center text-sm" title={fullNames}>
                <WithUserIcon more={label.more}>{label.names}</WithUserIcon>
            </span>
        );
    }

    const toggle = (id: number, checked: boolean) => {
        // Newly ticked staff go to the end: the first assignee stays first.
        setSelectedIds((current) => (checked ? [...current.filter((value) => value !== id), id] : current.filter((value) => value !== id)));
    };

    const onOpenChange = (next: boolean) => {
        setOpen(next);
        if (!next && !sameIds(selectedIds, savedIds)) {
            mutate({ assigned_to_ids: selectedIds });
        }
    };

    return (
        <DropdownMenu open={open} onOpenChange={onOpenChange}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={`${t("ticket.assigned_to.change")}: ${fullNames}`}
                    title={fullNames}
                    disabled={isPending}
                    className={cn(
                        "inline-flex h-8 max-w-56 items-center gap-1 whitespace-nowrap rounded-md text-sm",
                        "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                        "disabled:cursor-not-allowed disabled:opacity-50",
                    )}
                >
                    <WithUserIcon more={label.more}>{label.names}</WithUserIcon>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-72 w-max min-w-48 overflow-y-auto">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                    {t("ticket.assigned_to.choose_many")}
                </DropdownMenuLabel>
                {staffRows.map((staff) => (
                    <DropdownMenuCheckboxItem
                        key={staff.id}
                        checked={selectedIds.includes(staff.id)}
                        onCheckedChange={(checked) => toggle(staff.id, checked === true)}
                        onSelect={(event) => event.preventDefault()}
                        className="cursor-pointer whitespace-nowrap"
                    >
                        {staff.name}
                    </DropdownMenuCheckboxItem>
                ))}
                {selectedIds.length > 0 && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            className="cursor-pointer text-muted-foreground"
                            onSelect={(event) => {
                                event.preventDefault();
                                setSelectedIds([]);
                            }}
                        >
                            {t("ticket.assigned_to.clear")}
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/** The client's name links to the client view for staff who may open it; others see plain text. */
export function TicketClientCell({ client }: { client: TicketRow["client"] }) {
    const { hasPermission } = usePermissions();
    if (!client) return <span>—</span>;

    const clientId = client.uuid?.trim() ?? "";
    const canView = clientId !== "" && hasPermission("clients.show");

    return (
        <div className="text-sm">
            {canView ? (
                <ClientViewLink
                    clientId={clientId}
                    className="block font-medium underline-offset-4 hover:underline"
                >
                    {client.name}
                </ClientViewLink>
            ) : (
                <div className="font-medium">{client.name}</div>
            )}
            {client.phone && (
                <div className="text-muted-foreground">{client.phone}</div>
            )}
        </div>
    );
}

export const TicketColumns: ColumnDef<TicketRow>[] = [
    {
        accessorKey: "ticket_code",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.ticket_id.label" />
        ),
        cell: ({ row }) => <span>{row.original.ticket_code}</span>,
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "client",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.client.label" />
        ),
        cell: ({ row }) => <TicketClientCell client={row.original.client} />,
        enableSorting: false,
    },
    {
        accessorKey: "subject",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.subject.label" />
        ),
        cell: ({ row }) => <span>{row.original.subject?.name ?? "—"}</span>,
        enableSorting: false,
    },
    {
        accessorKey: "tag",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.tags.label" />
        ),
        cell: ({ row }) => {
            const tags = row.original.tag;
            if (!tags?.length) return <span>—</span>;
            return (
                <div className="flex flex-wrap gap-1">
                    {tags.map((tag) => (
                        <Badge key={tag.id} variant="outline" className="text-xs">
                            {tag.name}
                        </Badge>
                    ))}
                </div>
            );
        },
        enableSorting: false,
    },
    {
        // Kept as "staff" so saved column layouts still find it; the cell shows every assignee.
        accessorKey: "staff",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.assigned_to.label" />
        ),
        cell: ({ row }) => <TicketAssigneeSelect ticket={row.original} />,
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "messages_count",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.replies" />
        ),
        cell: ({ row }) => (
            <Badge variant="secondary">{row.original.messages_count ?? 0}</Badge>
        ),
        enableSorting: false,
    },
    {
        accessorKey: "priority",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.priority.label" />
        ),
        cell: ({ row }) => (
            <Badge variant={priorityVariant(row.original.priority)} className="capitalize">
                {row.original.priority}
            </Badge>
        ),
        enableSorting: false,
    },
    {
        accessorKey: "status",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.status.label" />
        ),
        cell: ({ row }) => <TicketStatusSelect ticket={row.original} />,
        enableSorting: false,
        enableHiding: false,
    },
    {
        accessorKey: "created_at",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="ticket.created_at" />
        ),
        enableSorting: false,
    },
    {
        id: "actions",
        header: ({ column }) => (
            <DataTableColumnHeader
                column={column}
                className="flex justify-end capitalize mr-3"
                title="common.actions"
            />
        ),
        cell: ({ row }) => <TicketRowActions row={row} />,
    },
];
