"use client";

import { usePermissions } from "@/context/app-provider";
import { Row } from "@tanstack/react-table";
import { Edit, Eye, MessageSquare } from "lucide-react";
import { FC } from "react";
import { TicketRow } from "./ticket-type";
import TicketForm from "./ticket-form";
import { useInPageActions } from "@/components/clients/workspace/in-page-actions";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";

interface TicketRowActionsProps {
    row: Row<TicketRow>;
}

/** A ticket row's actions. Shown as icons or a ⋯ menu (⚙ → Row actions on the tickets list). */
const TicketRowActions: FC<TicketRowActionsProps> = ({ row }) => {
    const { hasPermission } = usePermissions();
    // Client workspace: the ticket opens in a dialog there, not on its own page.
    const openInPage = useInPageActions()?.openTicket;
    const ticket = row.original;
    const ticketId = String(ticket.id);
    const viewUrl = `/tickets/view/${ticket.id}`;
    const canDeleteAsClient = hasPermission("client.tickets.delete") && ticket.messages_count === 0;
    const deleteUrl = canDeleteAsClient ? `/client-tickets/${ticketId}` : `/tickets/${ticketId}`;
    const openTarget = openInPage
        ? { onSelect: () => openInPage(ticket) }
        : { href: viewUrl };

    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "view",
                    label: "common.view",
                    icon: Eye,
                    permitted: hasPermission("tickets.show") || hasPermission("tickets.access"),
                    ...openTarget,
                },
                {
                    key: "edit",
                    label: "ticket.edit_title",
                    icon: Edit,
                    permitted: hasPermission("tickets.edit"),
                    dialog: (state) => (
                        <TicketForm mode="edit" data={{ id: ticket.id }} api="/tickets" method="PUT" {...state} />
                    ),
                },
                {
                    key: "reply",
                    label: "ticket.reply.title",
                    icon: MessageSquare,
                    permitted: hasPermission("tickets.reply") || hasPermission("client.tickets.reply"),
                    ...openTarget,
                },
                deleteRowAction({
                    // Staff delete any ticket; a client deletes its own only while it has no replies.
                    permitted: hasPermission("tickets.delete") || hasPermission("client.tickets.delete"),
                    visible: hasPermission("tickets.delete") || canDeleteAsClient,
                    api_url: deleteUrl,
                    keys: "tickets",
                    confirmMessage: "ticket.delete_confirmation",
                    buttonText: "common.confirm_delete",
                }),
            ]}
        />
    );
};

export default TicketRowActions;
