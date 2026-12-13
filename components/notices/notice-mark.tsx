import { NOTICE_MARK_TONE } from "@/components/notices/notice-text";
import type { NoticeSeverity } from "@/components/notices/notice-types";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from "lucide-react";

const ICONS = {
  critical: OctagonAlert,
  warning: AlertTriangle,
  info: Info,
  success: CheckCircle2,
} as const;

/** The round severity mark next to a notice in lists and dialogs. */
export function NoticeMark({ severity, className }: { severity: NoticeSeverity; className?: string }) {
  const Icon = ICONS[severity] ?? Info;

  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full border",
        NOTICE_MARK_TONE[severity] ?? NOTICE_MARK_TONE.info,
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}
