"use client";

import { useFetch } from "@/app/actions";
import { parseApiError } from "@/lib/helper/helper";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

/** Stops one pending SMS right away (no confirm), like Resend. The row action shows its spinner. */
export function useCommunicationQueueStop(smsId: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const { mutate: stop, isPending } = useMutation({
    mutationFn: async () => {
      const result = await useFetch({
        url: `/communication-queue/${smsId}/stop`,
        method: "POST",
      });
      if (!result?.success) throw result;
      return result?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communicationQueue"] });
      toast.success(t("communication_queue.stop_success"));
    },
    onError: (error: unknown) => {
      const msg = parseApiError(error);
      toast.error(t(String(msg || "common.request_failed")));
    },
  });

  return { stop, isPending };
}
