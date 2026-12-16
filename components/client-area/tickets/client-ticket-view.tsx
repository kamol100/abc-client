"use client";

import { FC, ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import MyBadge from "@/components/my-badge";
import { STATUS_OPTIONS, TicketRow } from "@/components/tickets/ticket-type";
import { ticketAssignees } from "@/components/tickets/ticket-assignees";
import { formatTicketTime } from "@/components/tickets/ticket-date";
import TicketMessageThread from "@/components/tickets/ticket-message-thread";
import ClientTicketReplyForm from "./client-ticket-reply-form";

interface Props {
  ticketId: string;
}

const priorityVariant = (p: string) => {
  switch (p) {
    case "high":
      return "destructive" as const;
    case "medium":
      return "secondary" as const;
    default:
      return "outline" as const;
  }
};

const panel = "rounded-xl border border-border bg-card text-card-foreground";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

/** The shape of the page while the ticket loads, so nothing moves when it arrives. */
function ClientTicketViewSkeleton() {
  return (
    <div className="flex w-full flex-col gap-4" aria-hidden>
      <Skeleton className="h-7 w-72" />
      <div className="flex flex-wrap items-start gap-4">
        <Skeleton className="h-[calc(100dvh-13rem)] min-h-[24rem] min-w-0 flex-[999_1_560px] rounded-xl md:h-[calc(100dvh-9.5rem)]" />
        <Skeleton className="h-64 min-w-0 flex-[1_1_300px] rounded-xl" />
      </div>
    </div>
  );
}

/**
 * The client's ticket, laid out like the staff page: the conversation (the client's own
 * messages on the right) and the ticket's details beside it.
 */
const ClientTicketView: FC<Props> = ({ ticketId }) => {
  const { t } = useTranslation();

  const { data, isLoading } = useApiQuery<ApiResponse<TicketRow>>({
    queryKey: ["client-ticket", ticketId],
    url: `client-tickets/${ticketId}`,
    pagination: false,
  });

  const ticket = data?.data;

  if (isLoading) return <ClientTicketViewSkeleton />;
  if (!ticket) return null;

  const canReply = ticket.status !== "closed" && ticket.status !== "resolved";
  const statusLabel = t(
    STATUS_OPTIONS.find((option) => option.value === ticket.status)?.label ?? "ticket.status.open",
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link
          href="/client/tickets"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {t("ticket.title_plural")}
        </Link>
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
          {ticket.subject?.name ?? t("ticket.title_single")}
        </h1>
        <span className="text-sm text-muted-foreground">{ticket.ticket_code}</span>
        <MyBadge type={ticket.status} variant="soft" size="sm">
          {statusLabel}
        </MyBadge>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section
          aria-label={t("ticket.conversation")}
          className={`${panel} flex h-[calc(100dvh-13rem)] min-h-[24rem] min-w-0 flex-[999_1_560px] flex-col overflow-hidden md:h-[calc(100dvh-9.5rem)]`}
        >
          <TicketMessageThread
            ticket={ticket}
            viewer="client"
            messagesUrl={`client-tickets/${ticketId}/messages`}
            queryKey="client-ticket-messages"
          />
          {canReply ? (
            <ClientTicketReplyForm ticketId={ticketId} />
          ) : (
            <p className="shrink-0 border-t bg-muted/30 p-4 text-sm text-muted-foreground">
              {t("ticket.reply.closed")}
            </p>
          )}
        </section>

        <aside
          aria-labelledby="client-ticket-details"
          className={`${panel} flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-4`}
        >
          <h2 id="client-ticket-details" className="text-sm font-semibold">
            {t("ticket.information")}
          </h2>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 text-sm">
            <Field label={t("ticket.status.label")}>
              <MyBadge type={ticket.status} variant="soft" size="sm">
                {statusLabel}
              </MyBadge>
            </Field>
            <Field label={t("ticket.priority.label")}>
              <Badge variant={priorityVariant(ticket.priority)}>
                {t(`ticket.priority.${ticket.priority}`)}
              </Badge>
            </Field>
            <Field label={t("ticket.subject.label")}>{ticket.subject?.name ?? "—"}</Field>
            <Field label={t("ticket.assigned_to.label")}>
              {ticketAssignees(ticket).map((staff) => staff.name).join(", ") || t("ticket.not_assigned")}
            </Field>
            <Field label={t("ticket.created_at")}>{formatTicketTime(ticket.created_at) || "—"}</Field>
            <Field label={t("ticket.updated_at")}>{formatTicketTime(ticket.updated_at) || "—"}</Field>
          </dl>
        </aside>
      </div>
    </div>
  );
};

export default ClientTicketView;
