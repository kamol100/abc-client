"use client";

import { useState } from "react";
import { useFetch } from "@/app/actions";
import { parseApiError } from "@/lib/helper/helper";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArchiveRestore } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CommunicationQueueRestoreOptions,
  defaultRestoreOptions,
  isRestoreOptionsValid,
  restorePayload,
  type RestoreOptionsValue,
} from "./communication-queue-restore-options";
import { CommunicationQueueConfirmFooter } from "./communication-queue-confirm-footer";

type Props = {
  smsId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Archive row: restore one deleted SMS (keep its status, or pending at a send time).
 * Opened by the row's Restore action; mounted fresh each time, so the options start from the defaults.
 */
export function CommunicationQueueRestoreDialog({ smsId, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [options, setOptions] = useState<RestoreOptionsValue>(defaultRestoreOptions);

  const { mutate: restore, isPending } = useMutation({
    mutationFn: async (value: RestoreOptionsValue) => {
      const result = await useFetch({
        url: `/communication-queue/${smsId}/restore`,
        method: "POST",
        data: restorePayload(value),
      });
      if (!result?.success) throw result;
      return result?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communicationQueueArchive"] });
      queryClient.invalidateQueries({ queryKey: ["communicationQueue"] });
      toast.success(t("communication_queue.restore.success"));
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      const msg = parseApiError(error);
      toast.error(t(String(msg || "common.request_failed")));
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("communication_queue.restore.label")}</DialogTitle>
        </DialogHeader>
        <CommunicationQueueRestoreOptions value={options} onChange={setOptions} />
        <CommunicationQueueConfirmFooter
          onCancel={() => onOpenChange(false)}
          onConfirm={() => restore(options)}
          confirmLabel="communication_queue.restore.submit"
          confirmIcon={ArchiveRestore}
          pending={isPending}
          disabled={!isRestoreOptionsValid(options)}
        />
      </DialogContent>
    </Dialog>
  );
}
