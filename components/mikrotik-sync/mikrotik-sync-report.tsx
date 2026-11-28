"use client";

import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import type { MikrotikSyncReport } from "@/components/mikrotik-sync/mikrotik-sync-type";

const KNOWN_REASONS = new Set(["client_missing", "not_in_mikrotik", "package_missing", "package_unpriced"]);

/** Shown in the All Sync dialog when some clients were skipped: the counts, then each skipped client with its reason. */
export default function MikrotikSyncReportView({
  report,
  onClose,
}: {
  report: MikrotikSyncReport;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const shown = report.skipped.length;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-medium text-foreground">
        {t("mikrotik_sync.sync.report.summary", { synced: report.synced, skipped: report.skipped_count })}
      </p>
      <ul
        aria-label={t("mikrotik_sync.sync.report.skipped_title")}
        className="max-h-64 divide-y divide-border overflow-y-auto rounded-md border border-border text-sm"
      >
        {report.skipped.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex flex-col gap-0.5 px-3 py-2">
            <span className="break-all font-medium text-foreground">{item.name}</span>
            <span className="text-muted-foreground">
              {t(`mikrotik_sync.sync.report.reasons.${KNOWN_REASONS.has(item.reason) ? item.reason : "unknown"}`, {
                profile: item.profile ?? "",
              })}
            </span>
          </li>
        ))}
      </ul>
      {report.skipped_count > shown && (
        <p className="text-xs text-muted-foreground">
          {t("mikrotik_sync.sync.report.more", { shown, total: report.skipped_count })}
        </p>
      )}
      <div className="flex justify-end">
        <MyButton
          action="cancel"
          type="button"
          size="default"
          variant="outline"
          title={t("mikrotik_sync.sync.report.close")}
          onClick={onClose}
          className="w-full sm:w-auto"
        />
      </div>
    </div>
  );
}
