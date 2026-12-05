"use client";

import { useFetch } from "@/app/actions";
import { parseApiError } from "@/lib/helper/helper";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { CommunicationQueueDeleteReasonDialog } from "./communication-queue-delete-reason-dialog";

type Props = {
  smsId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Deletes one SMS (any status) after the user writes a reason. Opened by the row's Delete action. */
export function CommunicationQueueDeleteDialog({ smsId, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { mutate: remove, isPending } = useMutation({
    mutationFn: async (reason: string) => {
      const result = await useFetch({
        url: `/communication-queue/${smsId}`,
        method: "DELETE",
        data: { reason },
      });
      if (!result?.success) throw result;
      return result?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communicationQueue"] });
      toast.success(t("communication_queue.delete_success"));
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      const msg = parseApiError(error);
      toast.error(t(String(msg || "common.request_failed")));
    },
  });

  return (
    <CommunicationQueueDeleteReasonDialog
      open={open}
      onOpenChange={onOpenChange}
      description="communication_queue.delete_confirm_one"
      isPending={isPending}
      onConfirm={(reason) => remove(reason)}
    />
  );
}
