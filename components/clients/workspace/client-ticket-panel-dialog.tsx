"use client";

import { FC } from "react";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import { Badge } from "@/components/ui/badge";
import { TicketAssigneeSelect, TicketStatusSelect } from "@/components/tickets/ticket-column";
import TicketMessageThread from "@/components/tickets/ticket-message-thread";
import TicketReplyForm from "@/components/tickets/ticket-reply-form";
import type { TicketRow } from "@/components/tickets/ticket-type";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

const priorityVariant = (priority: string) => {
    switch (priority) {
        case "high":
            return "destructive" as const;
        case "medium":
            return "secondary" as const;
        default:
            return "outline" as const;
    }
};

/**
 * One ticket of the client, inside the workspace: the conversation, the reply box, status and assignee.
 * The row from the list shows at once; the full ticket replaces it when it arrives.
 */
const ClientTicketPanelDialog: FC<{
    /** Null: closed. */
    ticket: TicketRow | null;
    onClose: () => void;
}> = ({ ticket: row, onClose }) => {
    const { t } = useTranslation();
    const ticketId = row ? String(row.id) : "";

    // Same cache entry as the ticket page.
    const { data } = useApiQuery<ApiResponse<TicketRow>>({
        queryKey: ["ticket", ticketId],
        url: `tickets/${ticketId}`,
        pagination: false,
        enabled: ticketId !== "",
    });
    const ticket = data?.data ?? row;

    return (
        <MyDialog
            open={row !== null}
            onOpenChange={(next) => !next && onClose()}
            title="client.workspace.ticket_title"
            titleValues={{ code: ticket?.ticket_code ?? "" }}
            size="3xl"
            contentClassName="w-[calc(100vw-2rem)] sm:w-full"
        >
            {ticket && (
                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                        <span className="font-semibold">{ticket.subject?.name ?? t("ticket.title_single")}</span>
                        <Badge variant={priorityVariant(ticket.priority)} className="shrink-0">
                            {t(`ticket.priority.${ticket.priority}`)}
                        </Badge>
                        <span className="ml-auto flex flex-wrap items-center gap-2">
                            <TicketStatusSelect ticket={ticket} />
                            <TicketAssigneeSelect ticket={ticket} />
                        </span>
                    </div>
                    {/* A fixed height: the dialog does not grow or move while messages load. */}
                    <section
                        aria-label={t("ticket.conversation")}
                        className="flex h-[min(62vh,36rem)] min-h-[18rem] flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground"
                    >
                        <TicketMessageThread ticket={ticket} />
                        <TicketReplyForm ticketId={ticketId} status={ticket.status} />
                    </section>
                </div>
            )}
        </MyDialog>
    );
};

export default ClientTicketPanelDialog;
