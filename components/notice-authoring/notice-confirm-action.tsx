"use client";

import { MyDialog } from "@/components/my-dialog";
import { NOTICE_LIST_QUERY_KEY } from "@/components/notice-authoring/notice-form";
import type { NoticeAuthorConfig } from "@/components/notice-authoring/notice-authoring-type";
import useApiMutation from "@/hooks/use-api-mutation";
import { useTranslation } from "react-i18next";

interface NoticeConfirmActionProps {
  author: NoticeAuthorConfig;
  id: string;
  action: "publish" | "end";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Asks before publishing a draft or ending a running notice. */
export function NoticeConfirmAction({ author, id, action, open, onOpenChange }: NoticeConfirmActionProps) {
  const { t } = useTranslation();
  const { mutateAsync, isPending } = useApiMutation({
    url: `/${author.api}/${id}/${action}`,
    method: "POST",
    invalidateKeys: NOTICE_LIST_QUERY_KEY,
    successMessage: `notice_authoring.confirm.${action}.done`,
  });

  return (
    <MyDialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title={`notice_authoring.confirm.${action}.title`}
      variant={action === "end" ? "destructive" : "default"}
      loading={isPending}
      confirmText={`notice_authoring.confirm.${action}.button`}
      onConfirm={async () => {
        await mutateAsync();
      }}
      onCancel={() => undefined}
    >
      <p className="text-sm text-muted-foreground">{t(`notice_authoring.confirm.${action}.message`)}</p>
    </MyDialog>
  );
}
