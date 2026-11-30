"use client";

import { FC, useEffect, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { TicketMessage, TicketRow } from "@/components/tickets/ticket-type";
import { formatTicketTime, initialsOf } from "@/components/tickets/ticket-date";
import { ticketAttachmentSrc, type TicketScope } from "@/lib/tickets/ticket-attachment-src";

interface TicketMessageThreadProps {
    ticket: TicketRow;
    /** Who is reading: their own messages sit on the right. Default staff. */
    viewer?: "staff" | "client";
    /** The messages API and its cache key; the client portal has its own. */
    messagesUrl?: string;
    queryKey?: string;
}

/** Closer than this to the end counts as reading the newest message. */
const NEAR_BOTTOM_PX = 120;

type Attachment = NonNullable<TicketMessage["attachments"]>[number];

type Bubble = {
    key: string;
    attachments: Attachment[];
    author: string;
    /** The reader's own side: on the right. */
    mine: boolean;
    note?: string;
    internal: boolean;
    time: string;
    text: string;
};

function MessageBubble({ bubble, scope }: { bubble: Bubble; scope: TicketScope }) {
    const { t } = useTranslation();
    const hasText = bubble.text.trim() !== "";

    return (
        <div className={cn("flex max-w-[85%] gap-2.5 sm:max-w-[78%]", bubble.mine && "flex-row-reverse self-end")}>
            <span
                aria-hidden
                className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    bubble.mine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                )}
            >
                {initialsOf(bubble.author)}
            </span>
            <div className={cn("flex min-w-0 flex-col gap-1", bubble.mine && "items-end")}>
                <span className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{bubble.author}</span>
                    {bubble.note ? ` · ${bubble.note}` : ""}
                    {bubble.time ? ` · ${bubble.time}` : ""}
                </span>
                {(hasText || bubble.internal) && (
                    <div
                        className={cn(
                            "whitespace-pre-wrap break-words px-3.5 py-2.5 text-sm leading-relaxed",
                            bubble.internal
                                ? "rounded-xl border border-dashed border-border bg-background text-foreground"
                                : bubble.mine
                                  ? "rounded-xl rounded-tr-sm bg-primary text-primary-foreground"
                                  : "rounded-xl rounded-tl-sm bg-muted text-foreground",
                        )}
                    >
                        {bubble.internal && (
                            <span className="mb-1 block text-xs font-medium text-muted-foreground">
                                {t("ticket.internal_note")}
                            </span>
                        )}
                        {bubble.text}
                    </div>
                )}
                {bubble.attachments.length > 0 && (
                    <ul className={cn("flex flex-wrap gap-2", bubble.mine && "justify-end")}>
                        {bubble.attachments.map((attachment) => {
                            const src = ticketAttachmentSrc(scope, attachment.id);
                            return (
                                <li key={attachment.id}>
                                    <a
                                        href={src}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="block h-28 w-28 overflow-hidden rounded-lg border bg-muted"
                                        aria-label={t("ticket.reply.images.open", { name: attachment.name ?? "" })}
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element -- a private image served by our proxy */}
                                        <img
                                            src={src}
                                            alt={attachment.name ?? ""}
                                            loading="lazy"
                                            className="h-full w-full object-cover"
                                        />
                                    </a>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}

/**
 * The ticket as a conversation: the message it was opened with, then every reply,
 * oldest first. New replies are picked up every 5 seconds.
 */
const TicketMessageThread: FC<TicketMessageThreadProps> = ({
    ticket,
    viewer = "staff",
    messagesUrl,
    queryKey = "ticket-messages",
}) => {
    const { t } = useTranslation();
    const staffReads = viewer === "staff";

    const scroller = useRef<HTMLDivElement>(null);
    // Whether the thread has been scrolled to the newest message once, and whether the reader is there now.
    const followed = useRef(false);
    const atBottom = useRef(true);

    const { data, isLoading } = useApiQuery<ApiResponse<TicketMessage[]>>({
        queryKey: [queryKey, ticket.id],
        url: messagesUrl ?? `tickets/${ticket.id}/messages`,
        pagination: false,
        refetchInterval: 5000,
    });

    // The API sends the newest first.
    const messages = [...(data?.data ?? [])].reverse();
    const opener = ticket.client?.name ?? ticket.user?.name ?? t("ticket.client.label");

    const bubbles: Bubble[] = [
        {
            key: "opening",
            author: opener,
            // The client's own words: on the client's side.
            mine: !staffReads,
            note: t("ticket.opened_the_ticket"),
            internal: false,
            time: formatTicketTime(ticket.created_at),
            text: ticket.message,
            attachments: [],
        },
        ...messages.map((message) => ({
            key: String(message.id),
            author: message.staff?.name ?? message.client?.name ?? "—",
            mine: staffReads === !message.client?.name,
            internal: message.is_internal === true,
            time: formatTicketTime(message.created_at),
            text: message.message,
            attachments: message.attachments ?? [],
        })),
    ];

    const lastKey = bubbles[bubbles.length - 1]?.key;
    const lastIsMine = bubbles[bubbles.length - 1]?.mine === true;

    // Follow the newest message: on first load, after the reader's own reply, and when
    // a new one arrives while the reader is already at the bottom. Someone reading older
    // messages is not pulled down.
    useLayoutEffect(() => {
        const box = scroller.current;
        if (!box || isLoading) return;
        if (!followed.current || lastIsMine || atBottom.current) {
            box.scrollTop = box.scrollHeight;
            followed.current = true;
        }
    }, [lastKey, lastIsMine, isLoading]);

    // The reply box grows (more lines, image previews) and the thread shrinks: keep a
    // reader who was at the newest message there.
    useEffect(() => {
        const box = scroller.current;
        if (!box || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(() => {
            if (atBottom.current) box.scrollTop = box.scrollHeight;
        });
        observer.observe(box);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            ref={scroller}
            onScroll={(event) => {
                const box = event.currentTarget;
                atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
            }}
            className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-4 sm:p-5"
            aria-live="polite"
        >
            {bubbles.map((bubble) => (
                <MessageBubble key={bubble.key} bubble={bubble} scope={staffReads ? "staff" : "client"} />
            ))}
            {isLoading && (
                <div className="flex max-w-[78%] gap-2.5 self-end" aria-hidden>
                    <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                    <Skeleton className="h-16 w-64" />
                </div>
            )}
            {!isLoading && messages.length === 0 && (
                <p className="text-center text-xs text-muted-foreground">{t("ticket.no_messages")}</p>
            )}
        </div>
    );
};

export default TicketMessageThread;
