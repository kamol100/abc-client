"use client";

import { FC, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import MyButton from "@/components/my-button";
import useApiMutation from "@/hooks/use-api-mutation";
import {
  replyIsEmpty,
  TicketReplySchema,
  TicketReplyInput,
} from "@/components/tickets/ticket-type";
import TextareaField from "@/components/form/textarea-field";
import { Form } from "@/components/ui/form";
import { sendOnEnter } from "@/components/tickets/ticket-reply-keys";
import {
  ReplyImageButton,
  ReplyImagePreviews,
  sendReplyWithImages,
  useReplyImages,
} from "@/components/tickets/reply-images";

interface Props {
  ticketId: string;
}

/** The reply box under the conversation, for the client. */
const ClientTicketReplyForm: FC<Props> = ({ ticketId }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [sendingImages, setSendingImages] = useState(false);
  const { images, add, remove, clear } = useReplyImages();

  const form = useForm<TicketReplyInput>({
    resolver: zodResolver(TicketReplySchema),
    defaultValues: { message: "" },
  });
  const { handleSubmit, reset, setError } = form;

  const { mutateAsync, isPending } = useApiMutation<unknown, TicketReplyInput>({
    url: `client-tickets/${ticketId}/messages`,
    method: "POST",
    invalidateKeys: "client-ticket-messages",
    successMessage: "ticket.reply.success",
  });

  const busy = isPending || sendingImages;

  const onSubmit = async (data: TicketReplyInput) => {
    if (replyIsEmpty(data.message, images.length)) {
      setError("message", { message: "ticket.reply.errors.required" });
      return;
    }

    if (images.length > 0) {
      setSendingImages(true);
      try {
        await sendReplyWithImages("client", ticketId, data.message ?? "", images);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t("common.request_failed"));
        return;
      } finally {
        setSendingImages(false);
      }
      toast.success(t("ticket.reply.success"));
      void queryClient.invalidateQueries({ queryKey: ["client-ticket-messages"] });
      clear();
    } else {
      await mutateAsync(data);
    }
    reset();
  };

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex shrink-0 flex-col gap-3 border-t bg-muted/30 p-4"
      >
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
        <div className="flex items-center gap-3">
          <ReplyImageButton images={images} onAdd={(files) => void add(files)} disabled={busy} />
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

export default ClientTicketReplyForm;
