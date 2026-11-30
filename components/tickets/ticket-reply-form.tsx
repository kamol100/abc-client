"use client";

import { FC, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import MyButton from "@/components/my-button";
import useApiMutation from "@/hooks/use-api-mutation";
import { replyIsEmpty, TicketReplySchema, TicketReplyInput, TicketRow } from "./ticket-type";
import { usePermissions } from "@/context/app-provider";
import TextareaField from "@/components/form/textarea-field";
import { Form } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { sendOnEnter } from "@/components/tickets/ticket-reply-keys";
import {
    ReplyImageButton,
    ReplyImagePreviews,
    sendReplyWithImages,
    useReplyImages,
} from "@/components/tickets/reply-images";

interface TicketReplyFormProps {
    ticketId: string;
    status: TicketRow["status"];
}

/** The reply box under the conversation. Staff who may change the status can resolve the ticket with the same send. */
const TicketReplyForm: FC<TicketReplyFormProps> = ({ ticketId, status }) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { hasPermission } = usePermissions();
    const [resolveAfterSend, setResolveAfterSend] = useState(false);
    const [sendingImages, setSendingImages] = useState(false);
    const { images, add, remove, clear } = useReplyImages();
    const canResolve = hasPermission("tickets.status.update") && status !== "resolved" && status !== "closed";

    const form = useForm<TicketReplyInput>({
        resolver: zodResolver(TicketReplySchema),
        defaultValues: { message: "" },
    });
    const { handleSubmit, reset, setError } = form;

    const { mutateAsync, isPending } = useApiMutation<unknown, TicketReplyInput>({
        url: `tickets/${ticketId}/messages`,
        method: "POST",
        invalidateKeys: "ticket-messages",
        successMessage: "ticket.reply.success",
    });

    const { mutateAsync: resolve, isPending: resolving } = useApiMutation<unknown, { status: TicketRow["status"] }>({
        url: `/ticket-status/${ticketId}`,
        method: "PUT",
        invalidateKeys: "tickets,ticket",
        successMessage: "ticket.status.updated",
    });

    const busy = isPending || resolving || sendingImages;

    const onSubmit = async (data: TicketReplyInput) => {
        if (replyIsEmpty(data.message, images.length)) {
            setError("message", { message: "ticket.reply.errors.required" });
            return;
        }

        if (images.length > 0) {
            setSendingImages(true);
            try {
                await sendReplyWithImages("staff", ticketId, data.message ?? "", images);
            } catch (error) {
                toast.error(error instanceof Error ? error.message : t("common.request_failed"));
                return;
            } finally {
                setSendingImages(false);
            }
            toast.success(t("ticket.reply.success"));
            void queryClient.invalidateQueries({ queryKey: ["ticket-messages"] });
            clear();
        } else {
            await mutateAsync(data);
        }

        reset();
        if (canResolve && resolveAfterSend) {
            await resolve({ status: "resolved" });
            setResolveAfterSend(false);
        }
    };

    if (!hasPermission("tickets.reply") && !hasPermission("tickets.access")) {
        return null;
    }

    return (
        <Form {...form}>
            <form onSubmit={handleSubmit(onSubmit)} className="flex shrink-0 flex-col gap-3 border-t bg-muted/30 p-4">
                <TextareaField
                    name="message"
                    label={{
                        labelText: "ticket.reply.title",
                        // Optional when the reply carries an image.
                        mandatory: false,
                    }}
                    placeholder="ticket.reply.placeholder"
                    rows={3}
                    onKeyDown={sendOnEnter(busy)}
                />
                <ReplyImagePreviews images={images} onRemove={remove} disabled={busy} />
                <div className="flex flex-wrap items-center gap-3">
                    <ReplyImageButton images={images} onAdd={(files) => void add(files)} disabled={busy} />
                    {canResolve && (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                            <Checkbox
                                checked={resolveAfterSend}
                                onCheckedChange={(checked) => setResolveAfterSend(checked === true)}
                            />
                            {t("ticket.reply.resolve_after_send")}
                        </label>
                    )}
                    <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">
                        {t("ticket.reply.enter_hint")}
                    </span>
                    <MyButton
                        action="save"
                        type="submit"
                        variant="default"
                        size="default"
                        className="ml-auto sm:ml-0"
                        loading={busy}
                        title={t("ticket.reply.send")}
                    />
                </div>
            </form>
        </Form>
    );
};

export default TicketReplyForm;
