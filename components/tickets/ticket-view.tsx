"use client";

import { FC, ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ExternalLink, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { ApiRequestError } from "@/lib/api/api-request-error";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import { usePermissions } from "@/context/app-provider";
import { TicketAssigneeSelect, TicketStatusSelect } from "@/components/tickets/ticket-column";
import { formatTicketTime, initialsOf } from "@/components/tickets/ticket-date";
import TicketMessageThread from "@/components/tickets/ticket-message-thread";
import TicketReplyForm from "@/components/tickets/ticket-reply-form";
import { TicketRow } from "@/components/tickets/ticket-type";

interface TicketViewProps {
    ticketId: string;
}

const priorityVariant = (p: string) => {
    switch (p) {
        case "high": return "destructive" as const;
        case "medium": return "secondary" as const;
        default: return "outline" as const;
    }
};

const panel = "rounded-xl border border-border bg-card text-card-foreground";
const actionLink =
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted";

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{children}</dd>
        </>
    );
}

/** The shape of the page while the ticket loads, so nothing moves when it arrives. */
function TicketViewSkeleton() {
    return (
        <div className="flex w-full flex-col gap-4" aria-hidden>
            <Skeleton className="h-7 w-72" />
            <div className="flex flex-wrap items-start gap-4">
                <Skeleton className="h-[calc(100dvh-13rem)] min-h-[24rem] min-w-0 flex-[999_1_560px] rounded-xl md:h-[calc(100dvh-9.5rem)]" />
                <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
                    <Skeleton className="h-64 rounded-xl" />
                    <Skeleton className="h-48 rounded-xl" />
                </div>
            </div>
        </div>
    );
}

/** The API answers 404 for a ticket assigned to another staff member, or one that is gone. */
function isNotFound(error: unknown): boolean {
    return error instanceof ApiRequestError && error.status === 404;
}

/** In place of the ticket when it cannot be opened, with the way back to the list. */
function TicketUnavailable() {
    const { t } = useTranslation();
    return (
        <div className={`${panel} mx-auto flex w-full max-w-lg flex-col items-center gap-3 p-8 text-center`}>
            <h1 className="text-lg font-semibold">{t("ticket.unavailable.title")}</h1>
            <p className="text-sm text-muted-foreground">{t("ticket.unavailable.text")}</p>
            <Link href="/tickets" className={actionLink}>
                <ChevronLeft className="h-4 w-4" aria-hidden />
                {t("ticket.back_to_list")}
            </Link>
        </div>
    );
}

/**
 * A ticket as a conversation (left) with its details and client (right).
 * On a narrow screen the details move under the conversation.
 */
const TicketView: FC<TicketViewProps> = ({ ticketId }) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();

    const { data, isLoading, error } = useApiQuery<ApiResponse<TicketRow>>({
        queryKey: ["ticket", ticketId],
        url: `tickets/${ticketId}`,
        pagination: false,
        retry: (failureCount, failure) => !isNotFound(failure) && failureCount < 2,
    });

    const ticket = data?.data;

    if (isLoading) return <TicketViewSkeleton />;
    // Checked before the data: after assigning the ticket to someone else, the refetch is a 404
    // while the old ticket is still cached.
    if (isNotFound(error)) return <TicketUnavailable />;
    if (!ticket) return null;

    const client = ticket.client;
    const clientUuid = client?.uuid?.trim() ?? "";
    const canOpenClient = clientUuid !== "" && hasPermission("clients.show");
    const phone = client?.phone?.trim() ?? "";

    return (
        <div className="flex w-full flex-col gap-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Link
                    href="/tickets"
                    className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                >
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                    {t("ticket.title_plural")}
                </Link>
                <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                    {ticket.subject?.name ?? t("ticket.title_single")}
                </h1>
                <span className="text-sm text-muted-foreground">{ticket.ticket_code}</span>
                <Badge variant={priorityVariant(ticket.priority)} className="shrink-0">
                    {t(`ticket.priority.${ticket.priority}`)}
                </Badge>
            </div>

            <div className="flex flex-wrap items-start gap-4">
                <section
                    aria-label={t("ticket.conversation")}
                    className={`${panel} flex h-[calc(100dvh-13rem)] min-h-[24rem] min-w-0 flex-[999_1_560px] flex-col overflow-hidden md:h-[calc(100dvh-9.5rem)]`}
                >
                    <TicketMessageThread ticket={ticket} />
                    <TicketReplyForm ticketId={ticketId} status={ticket.status} />
                </section>

                <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
                    <section aria-labelledby="ticket-details" className={`${panel} flex flex-col gap-3 p-4`}>
                        <h2 id="ticket-details" className="text-sm font-semibold">
                            {t("ticket.information")}
                        </h2>
                        <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 text-sm">
                            <Field label={t("ticket.status.label")}>
                                <TicketStatusSelect ticket={ticket} />
                            </Field>
                            <Field label={t("ticket.assigned_to.label")}>
                                <TicketAssigneeSelect ticket={ticket} />
                            </Field>
                            <Field label={t("ticket.priority.label")}>{t(`ticket.priority.${ticket.priority}`)}</Field>
                            <Field label={t("ticket.subject.label")}>{ticket.subject?.name ?? "—"}</Field>
                            <Field label={t("ticket.tags.label")}>
                                {ticket.tag && ticket.tag.length > 0 ? (
                                    <span className="flex flex-wrap gap-1">
                                        {ticket.tag.map((tag) => (
                                            <Badge key={tag.id} variant="outline" className="text-xs font-normal">
                                                {tag.name}
                                            </Badge>
                                        ))}
                                    </span>
                                ) : (
                                    "—"
                                )}
                            </Field>
                            {ticket.user?.name && <Field label={t("ticket.opened_by")}>{ticket.user.name}</Field>}
                            <Field label={t("ticket.created_at")}>{formatTicketTime(ticket.created_at) || "—"}</Field>
                            <Field label={t("ticket.updated_at")}>{formatTicketTime(ticket.updated_at) || "—"}</Field>
                        </dl>
                    </section>

                    {client && (
                        <section aria-labelledby="ticket-client" className={`${panel} flex flex-col gap-3 p-4`}>
                            <h2 id="ticket-client" className="sr-only">
                                {t("ticket.client.label")}
                            </h2>
                            <div className="flex items-center gap-3">
                                <span
                                    aria-hidden
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold"
                                >
                                    {initialsOf(client.name)}
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold">{client.name}</p>
                                    <p className="text-xs text-muted-foreground">{t("ticket.client.label")}</p>
                                </div>
                            </div>
                            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                                <Field label={t("ticket.client_phone")}>{phone || "—"}</Field>
                                {client.current_address && (
                                    <Field label={t("ticket.client_address")}>{client.current_address}</Field>
                                )}
                            </dl>
                            {(phone || canOpenClient) && (
                                <div className="grid grid-cols-2 gap-2">
                                    {phone && (
                                        <a href={`tel:${phone}`} className={actionLink}>
                                            <Phone className="h-4 w-4" aria-hidden />
                                            {t("ticket.call")}
                                        </a>
                                    )}
                                    {canOpenClient && (
                                        <ClientViewLink clientId={clientUuid} className={actionLink}>
                                            <ExternalLink className="h-4 w-4" aria-hidden />
                                            {t("ticket.open_client")}
                                        </ClientViewLink>
                                    )}
                                </div>
                            )}
                        </section>
                    )}
                </aside>
            </div>
        </div>
    );
};

export default TicketView;
