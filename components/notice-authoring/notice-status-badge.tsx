import type { NoticeDisplayStatus } from "@/components/notice-authoring/notice-authoring-type";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const TONE: Record<NoticeDisplayStatus, string> = {
  active: "bg-success/15 text-success",
  scheduled: "bg-info/15 text-info",
  draft: "bg-warning text-warning-foreground",
  ended: "bg-muted text-muted-foreground",
};

/** Draft, scheduled, active or ended (worked out by the API from status and dates). */
export function NoticeStatusBadge({ status, className }: { status: NoticeDisplayStatus; className?: string }) {
  const { t } = useTranslation();

  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold", TONE[status] ?? TONE.ended, className)}>
      {t(`notice_authoring.status.${status}`)}
    </span>
  );
}
