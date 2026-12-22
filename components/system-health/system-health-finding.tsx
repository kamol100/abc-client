"use client";

import { FC, useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { CalendarClock, EyeOff, Eye } from "lucide-react";
import MyButton from "@/components/my-button";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import useApiMutation from "@/hooks/use-api-mutation";
import {
  checkTextKey,
  missingSteps,
  TONE_STYLE,
  type HealthAudience,
  type HealthCell,
  type HealthFinding,
  type HealthReport,
} from "@/components/system-health/system-health-model";
import { ToneIcon, TonePill } from "@/components/system-health/system-health-tone";
import SystemHealthTerminationDialog from "@/components/system-health/system-health-termination-dialog";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/components/monitoring/monitoring-format";

type Props = {
  finding: HealthFinding;
  audience: HealthAudience;
  /** Hide / show again is offered only on the caller's own report. */
  canDismiss: boolean;
  hidden?: boolean;
  /** A company manager inside this reseller's panel: each client row gets "Set date". */
  canSetTermination?: boolean;
  onReport: (report: HealthReport) => void;
};

/** The check whose client rows the company manager can repair from the reseller's panel. */
const TERMINATION_CHECK = "clients_without_termination_date";

/**
 * One problem: what it is, why it matters, how it gets fixed, and the records it is about.
 */
const SystemHealthFinding: FC<Props> = ({ finding, audience, canDismiss, hidden = false, canSetTermination = false, onReport }) => {
  const { t, i18n } = useTranslation();
  const style = TONE_STYLE[finding.severity];
  const managing = canSetTermination && finding.check === TERMINATION_CHECK && !hidden;
  const textKey = (part: "title" | "what" | "why" | "todo") =>
    // The company manager inside the reseller panel fixes it here, so the steps speak to them.
    managing && part === "todo"
      ? `system_health.checks.${TERMINATION_CHECK}.todo_manager`
      : checkTextKey((key) => i18n.exists(key), finding.check, part, audience);
  const params = finding.params;

  const dismiss = useApiMutation<HealthReport, { check: string }>({
    url: "system-health/dismissals",
    onSuccess: onReport,
  });
  const restore = useApiMutation<HealthReport>({
    url: `system-health/dismissals/${finding.check}`,
    method: "DELETE",
    onSuccess: onReport,
  });

  return (
    <article
      className={cn("rounded-lg border border-l-4 bg-card p-4 shadow-sm", style.border, hidden && "opacity-70")}
      data-testid={`health-finding-${finding.check}`}
    >
      <header className="flex items-start gap-3">
        <ToneIcon tone={finding.severity} />
        <div className="min-w-0 flex-1">
          <TonePill tone={finding.severity} className="uppercase tracking-wide">
            {t(`system_health.severity.${finding.severity}`)}
          </TonePill>
          <h3 className="mt-1 text-base font-semibold leading-snug">{t(textKey("title"), params)}</h3>
        </div>
      </header>

      <dl className="mt-3 grid gap-3 text-sm [grid-template-columns:repeat(auto-fit,minmax(14rem,1fr))]">
        {(["what", "why", "todo"] as const).map((part) => (
          <div key={part}>
            <dt className="text-xs font-medium text-muted-foreground">{t(`system_health.parts.${part}`)}</dt>
            {/* A text may list steps on lines of their own. */}
            <dd className="mt-0.5 whitespace-pre-line">{t(textKey(part), params)}</dd>
          </div>
        ))}
      </dl>

      {finding.rows.length > 0 && (
        <FindingRows
          finding={finding}
          canSetTermination={managing}
          onReport={onReport}
        />
      )}

      {canDismiss && (finding.dismissable || hidden) && (
      <footer className="mt-3 flex flex-wrap items-center gap-2">
        {canDismiss && finding.dismissable && !hidden && (
          <MyButton
            icon={false}
            size="sm"
            variant="ghost"
            loading={dismiss.isPending}
            onClick={() => dismiss.mutate({ check: finding.check })}
            data-testid={`health-hide-${finding.check}`}
          >
            {!dismiss.isPending && <EyeOff aria-hidden />}
            {t("system_health.hide")}
          </MyButton>
        )}
        {canDismiss && hidden && (
          <MyButton
            icon={false}
            size="sm"
            variant="ghost"
            loading={restore.isPending}
            onClick={() => restore.mutate()}
            data-testid={`health-show-${finding.check}`}
          >
            {!restore.isPending && <Eye aria-hidden />}
            {t("system_health.show_again")}
          </MyButton>
        )}
      </footer>
      )}
    </article>
  );
};

/** The affected records. Wide tables scroll inside the card, never the page. */
const FindingRows: FC<{ finding: HealthFinding; canSetTermination: boolean; onReport: (report: HealthReport) => void }> = ({
  finding,
  canSetTermination,
  onReport,
}) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<{ uuid: string; name: string } | null>(null);

  return (
    <div className="mt-3">
      <div className="max-h-72 overflow-auto rounded-md border">
        <table className="w-full min-w-[28rem] text-sm">
          <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
            <tr>
              {finding.columns.map((column) => (
                <th key={column} className="px-3 py-2 font-medium">
                  {t(`system_health.columns.${column}`)}
                </th>
              ))}
              {canSetTermination && <th className="px-3 py-2 text-right font-medium">{t("system_health.columns.action")}</th>}
            </tr>
          </thead>
          <tbody>
            {finding.rows.map((row, index) => (
              <tr key={index} className="border-t">
                {finding.columns.map((column) => (
                  <td key={column} className="px-3 py-2 align-top">
                    <FindingCell column={column} row={row} />
                  </td>
                ))}
                {canSetTermination && (
                  <td className="px-3 py-1.5 text-right">
                    {typeof row.uuid === "string" && (
                      <MyButton
                        icon={false}
                        size="sm"
                        onClick={() => setEditing({ uuid: String(row.uuid), name: String(row.name ?? "") })}
                        data-testid={`health-set-termination-${row.uuid}`}
                      >
                        <CalendarClock aria-hidden />
                        {t("system_health.termination.button")}
                      </MyButton>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {finding.total > finding.rows.length && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("system_health.more_rows", { shown: finding.rows.length, total: finding.total })}
        </p>
      )}
      {editing && (
        <SystemHealthTerminationDialog
          key={editing.uuid}
          client={editing}
          onClose={() => setEditing(null)}
          onReport={onReport}
        />
      )}
    </div>
  );
};

const FindingCell: FC<{ column: string; row: Record<string, HealthCell> }> = ({ column, row }) => {
  const { t } = useTranslation();
  const value = row[column];

  switch (column) {
    case "client":
      return typeof row.uuid === "string" ? (
        <ClientViewLink clientId={row.uuid} className="text-primary hover:underline">
          {row.name}
          {row.sid ? <span className="text-muted-foreground"> · {t("system_health.client_sid", { sid: row.sid })}</span> : null}
        </ClientViewLink>
      ) : (
        <>{row.name}</>
      );
    case "company":
      return typeof row.company_id === "number" ? (
        <Link href={`/system-health?company_id=${row.company_id}`} className="text-primary hover:underline">
          {value}
        </Link>
      ) : (
        <>{value}</>
      );
    case "reseller":
      return <>{value ?? t("system_health.own_clients")}</>;
    case "missing":
      return <>{missingSteps(value).map((step) => t(`system_health.sms_steps.${step}`)).join(", ")}</>;
    case "step":
      return <>{t(`system_health.sms_steps.${value}`)}</>;
    case "state":
      return <TonePill tone={value === "done" ? "healthy" : "critical"}>{t(`system_health.step_state.${value}`)}</TonePill>;
    case "location_access":
      // Refused on the phone (red); never reported or no app login (yellow).
      return (
        <TonePill tone={value === "denied" || value === "denied_forever" ? "critical" : "warning"}>
          {t(`system_health.location_access.${value}`)}
        </TonePill>
      );
    case "plan":
    case "invoice_type":
      // Subscription setup of a tenant or reseller: there (green) or missing (red).
      return (
        <TonePill tone={value === "ok" ? "healthy" : "critical"}>{t(`system_health.setup_state.${value}`)}</TonePill>
      );
    case "channel_status":
      return (
        <TonePill tone={value === "active" ? "healthy" : "warning"}>{t(`system_health.channel_status.${value}`)}</TonePill>
      );
    case "gateway":
      return <>{value ? t(`system_health.gateway.${value}`) : "—"}</>;
    case "last_read":
      // When a hotspot zone's router was last read; never, for a zone that has not been read yet.
      return <>{typeof value === "string" ? formatDateTime(value) : t("system_health.hotspot.never_read")}</>;
    case "sale_block":
      // Why customers cannot buy on a hotspot login page: bKash, or the books.
      return <>{t(`system_health.hotspot.sale_block.${value}`)}</>;
    case "network":
      return value === "deleted" ? (
        <TonePill tone="critical">{t("system_health.network_deleted")}</TonePill>
      ) : (
        <>{value ?? "—"}</>
      );
    default:
      return <>{value ?? "—"}</>;
  }
};

export default SystemHealthFinding;
