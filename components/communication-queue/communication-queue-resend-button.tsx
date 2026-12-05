"use client";

import { useFetch } from "@/app/actions";
import { parseApiError } from "@/lib/helper/helper";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

/** Resends one stopped or failed SMS right away (no confirm). The row action shows its spinner. */
export function useCommunicationQueueResend(smsId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { mutate: resend, isPending } = useMutation({
    mutationFn: async () => {
      const result = await useFetch({
        url: `/communication-queue/${smsId}/resend`,
        method: "POST",
        data: { sms: "single" },
      });
      if (!result?.success) throw result;
      return result?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communicationQueue"] });
      toast.success(t("communication_queue.resend_success"));
    },
    onError: (error: unknown) => {
      const msg = parseApiError(error);
      toast.error(t(String(msg || "common.request_failed")));
    },
  });

  return { resend, isPending };
}
