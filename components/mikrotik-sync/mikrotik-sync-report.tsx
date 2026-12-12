"use client";

import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import type { MikrotikSyncReport } from "@/components/mikrotik-sync/mikrotik-sync-type";

/** Reason codes of All Sync and Bulk Import. Each dialog's translations hold the ones its API can send. */
const KNOWN_REASONS = new Set([
  "client_missing",
  "not_in_mikrotik",
  "package_missing",
  "package_unpriced",
  "already_exists",
  "client_limit_reached",
  "name_missing",
  "router_unreachable",
  "network_missing",
  "failed",
]);

/**
 * Shown in the All Sync and Bulk Import dialogs when some clients were skipped: the counts, then
 * each skipped client with its reason. `i18nPrefix` picks the dialog's own wording.
 */
export default function MikrotikSyncReportView({
  report,
  onClose,
  i18nPrefix = "mikrotik_sync.sync.report",
}: {
  report: MikrotikSyncReport;
  onClose: () => void;
  i18nPrefix?: string;
}) {
  const { t } = useTranslation();
  const shown = report.skipped.length;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-medium text-foreground">
        {t(`${i18nPrefix}.summary`, { synced: report.synced, skipped: report.skipped_count })}
      </p>
      <ul
        aria-label={t(`${i18nPrefix}.skipped_title`)}
        className="max-h-64 divide-y divide-border overflow-y-auto rounded-md border border-border text-sm"
      >
        {report.skipped.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex flex-col gap-0.5 px-3 py-2">
            <span className="break-all font-medium text-foreground">{item.name}</span>
            <span className="text-muted-foreground">
              {t(`${i18nPrefix}.reasons.${KNOWN_REASONS.has(item.reason) ? item.reason : "unknown"}`, {
                profile: item.profile ?? "",
              })}
            </span>
          </li>
        ))}
      </ul>
      {report.skipped_count > shown && (
        <p className="text-xs text-muted-foreground">
          {t(`${i18nPrefix}.more`, { shown, total: report.skipped_count })}
        </p>
      )}
      <div className="flex justify-end">
        <MyButton
          action="cancel"
          type="button"
          size="default"
          variant="outline"
          title={t(`${i18nPrefix}.close`)}
          onClick={onClose}
          className="w-full sm:w-auto"
        />
      </div>
    </div>
  );
}
