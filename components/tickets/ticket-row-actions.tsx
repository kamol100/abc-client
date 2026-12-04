"use client";

import MyTooltip from "@/components/my-tooltip";
import { DeleteModal } from "@/components/delete-modal";
import { usePermissions } from "@/context/app-provider";
import { Row } from "@tanstack/react-table";
import { Eye, MessageSquare, Pencil } from "lucide-react";
import Link from "next/link";
import { FC } from "react";
import { useTranslation } from "react-i18next";
import { TicketRow } from "./ticket-type";
import MyButton from "../my-button";
import TicketForm from "./ticket-form";
import { useInPageActions } from "@/components/clients/workspace/in-page-actions";

interface TicketRowActionsProps {
    row: Row<TicketRow>;
}

const TicketRowActions: FC<TicketRowActionsProps> = ({ row }) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    // Client workspace: the ticket opens in a dialog there, not on its own page.
    const openInPage = useInPageActions()?.openTicket;
    const ticket = row.original;
    const ticketId = String(ticket.id);
    const viewUrl = `/tickets/view/${ticket.id}`;
    const canDeleteAsClient = hasPermission("client.tickets.delete") && ticket.messages_count === 0;
    const deleteUrl = canDeleteAsClient ? `/client-tickets/${ticketId}` : `/tickets/${ticketId}`;

    return (
        <div className="flex items-center justify-end gap-2 mr-3">
            {(hasPermission("tickets.show") || hasPermission("tickets.access")) && (
                <MyTooltip content="common.view" placement="top" delay={0}>
                    {openInPage ? (
                        <MyButton
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            type="button"
                            icon={false}
                            onClick={() => openInPage(ticket)}
                            aria-label={t("common.view")}
                        >
                            <Eye className="h-4 w-4" />
                        </MyButton>
                    ) : (
                        <MyButton variant="outline" size="icon" className="h-8 w-8" asChild>
                            <Link href={viewUrl} aria-label={t("common.view")}>
                                <Eye className="h-4 w-4" />
                            </Link>
                        </MyButton>
                    )}
                </MyTooltip>
            )}
            {hasPermission("tickets.edit") && (
                <TicketForm
                    mode="edit"
                    data={{ id: ticket.id }}
                    api="/tickets"
                    method="PUT"
                />
            )}
            {(hasPermission("tickets.reply") || hasPermission("client.tickets.reply")) && (
                <MyTooltip content="ticket.reply.title" placement="top" delay={0}>
                    {openInPage ? (
                        <MyButton
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            type="button"
                            icon={false}
                            onClick={() => openInPage(ticket)}
                            aria-label={t("ticket.reply.title")}
                        >
                            <MessageSquare className="h-4 w-4" />
                        </MyButton>
                    ) : (
                        <MyButton variant="outline" size="icon" className="h-8 w-8" asChild>
                            <Link href={viewUrl} aria-label={t("ticket.reply.title")}>
                                <MessageSquare className="h-4 w-4" />
                            </Link>
                        </MyButton>
                    )}
                </MyTooltip>
            )}
            {(hasPermission("tickets.delete") || canDeleteAsClient) && (
                <DeleteModal
                    api_url={deleteUrl}
                    keys="tickets"
                    confirmMessage="ticket.delete_confirmation"
                    buttonText="common.confirm_delete"
                />
            )}
        </div>
    );
};

export default TicketRowActions;
