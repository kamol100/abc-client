"use client";

import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { useLanguage } from "@/hooks/use-language";
import { NoticeCta } from "@/components/notices/notice-cta";
import { NoticeImage } from "@/components/notices/notice-image";
import { NoticeMark } from "@/components/notices/notice-mark";
import { NoticeMeta } from "@/components/notices/notice-meta";
import { localized } from "@/components/notices/notice-text";
import type { NoticeItem } from "@/components/notices/notice-types";
import type { NoticeAction } from "@/components/notices/notice-feed-provider";
import { useTranslation } from "react-i18next";

interface NoticeDialogProps {
  item: NoticeItem | null;
  onClose: () => void;
  onAction: (action: NoticeAction, key: string) => void;
}

/**
 * One notice in full: opened from a banner, the board, the inbox, or by itself as a popup.
 * "I understand" acknowledges for the whole account; until then a must-acknowledge notice
 * comes back on the next visit.
 */
export function NoticeDialog({ item, onClose, onAction }: NoticeDialogProps) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const title = item ? localized(item.title, language) : "";
  const body = item ? localized(item.body, language) : "";

  return (
    <MyDialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      // The notice text goes in as a value, never as a translation key.
      title={item ? "notices.dialog.title" : undefined}
      titleValues={{ title }}
      size="md"
      footer={
        item ? (
          <div className="flex w-full flex-wrap justify-end gap-2">
            {item.cta ? <NoticeCta cta={item.cta} size="default" onClick={onClose} /> : null}
            {item.needs_ack ? (
              <MyButton
                icon={false}
                variant="default"
                size="default"
                title="notices.actions.acknowledge"
                onClick={() => {
                  onAction("acknowledge", item.key);
                  onClose();
                }}
              />
            ) : (
              <MyButton icon={false} variant="default" size="default" title="notices.actions.close" onClick={onClose} />
            )}
          </div>
        ) : null
      }
    >
      {item ? (
        <div className="flex gap-3" data-testid="notice-dialog">
          <NoticeMark severity={item.severity} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <NoticeImage src={item.image} alt={title} />
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">{body}</p>
            <NoticeMeta item={item} />
            {item.needs_ack ? <p className="text-xs text-muted-foreground">{t("notices.ack_hint")}</p> : null}
          </div>
        </div>
      ) : null}
    </MyDialog>
  );
}
