"use client";

import { FC, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronDown } from "lucide-react";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import useApiMutation from "@/hooks/use-api-mutation";
import MyButton from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/context/app-provider";
import SystemHealthFinding from "@/components/system-health/system-health-finding";
import {
  checkTextKey,
  HEALTH_REPORT_KEY,
  HEALTH_SUMMARY_KEY,
  healthTone,
  TONE_STYLE,
  type HealthAudience,
  type HealthReport,
  type HealthSeverity,
  type HealthTenant,
} from "@/components/system-health/system-health-model";
import { ToneIcon, TonePill } from "@/components/system-health/system-health-tone";
import { cn } from "@/lib/utils";

/** Same shape as the loaded page: tiles, then two cards. */
const ReportSkeleton: FC = () => (
  <div className="space-y-4" aria-hidden="true">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-20 rounded-lg" />
      ))}
    </div>
    <Skeleton className="h-56 w-full rounded-lg" />
    <Skeleton className="h-56 w-full rounded-lg" />
  </div>
);

function formatTime(value: string | null, language: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

/**
 * System health: the latest diagnosis of the signed-in account. The platform sees its own checks
 * and every tenant (and may open a tenant's report); a company sees itself and its resellers;
 * a reseller sees only itself. Runs daily; "Run now" checks again.
 */
const SystemHealthView: FC = () => {
  const { t, i18n } = useTranslation();
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const tenantId = searchParams.get("company_id");
  const viewingTenant = tenantId !== null && /^\d+$/.test(tenantId);

  const { data, isLoading, isError, refetch } = useApiQuery<ApiResponse<HealthReport>>({
    queryKey: [...HEALTH_REPORT_KEY],
    url: "system-health",
    params: viewingTenant ? { company_id: tenantId } : undefined,
    pagination: false,
    // The last report stays on screen while another tenant's loads.
    placeholderData: (previous) => previous,
  });
  const report = data?.data;

  const showReport = useCallback(
    (next: HealthReport) => {
      queryClient.setQueryData([...HEALTH_REPORT_KEY], { success: true, data: next });
      void queryClient.invalidateQueries({ queryKey: [...HEALTH_SUMMARY_KEY] });
    },
    [queryClient],
  );

  const run = useApiMutation<HealthReport>({
    url: "system-health/run",
    successMessage: "system_health.run_done",
    onSuccess: showReport,
  });

  const ownReport = !viewingTenant;
  const audience: HealthAudience = report?.audience ?? "company";
  const tone = healthTone(report?.counts);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold sm:text-2xl">{t("system_health.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {report
              ? t("system_health.last_run", { time: formatTime(report.ran_at, i18n.language) })
              : t("system_health.subtitle")}
          </p>
        </div>
        {ownReport && hasPermission("system-health.run") && (
          <MyButton
            action="sync"
            title="system_health.run_now"
            loading={run.isPending}
            disabled={run.isPending}
            onClick={() => run.mutate()}
            data-testid="health-run-now"
          />
        )}
      </div>

      {viewingTenant && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
          <MyButton asChild size="sm" variant="ghost">
            <Link href="/system-health">
              <ArrowLeft aria-hidden />
              {t("system_health.back_to_platform")}
            </Link>
          </MyButton>
          <span>{t("system_health.viewing_tenant", { id: tenantId })}</span>
        </div>
      )}

      {isLoading && !report ? (
        <ReportSkeleton />
      ) : isError || !report ? (
        <div className="rounded-lg border p-6 text-center text-sm">
          <p>{t("system_health.load_failed")}</p>
          <MyButton className="mt-3" action="reset" title="system_health.retry" onClick={() => void refetch()} />
        </div>
      ) : (
        <>
          <SeverityTiles report={report} />

          {report.findings.length === 0 ? (
            <div
              className={cn("flex items-center gap-3 rounded-lg border p-4", TONE_STYLE.healthy.border, TONE_STYLE.healthy.soft)}
              data-testid="health-all-clear"
            >
              <ToneIcon tone="healthy" className="size-10" iconClassName="size-5" />
              <div>
                <p className="font-semibold">{t("system_health.all_clear")}</p>
                <p className="text-sm text-muted-foreground">{t("system_health.all_clear_hint")}</p>
              </div>
            </div>
          ) : (
            <section className="flex flex-col gap-3" aria-label={t(`system_health.tone.${tone}`)}>
              {report.findings.map((finding) => (
                <SystemHealthFinding
                  key={finding.check}
                  finding={finding}
                  audience={audience}
                  canDismiss={ownReport && hasPermission("system-health.dismiss")}
                  canSetTermination={ownReport && Boolean(report.actions?.set_client_termination)}
                  onReport={showReport}
                />
              ))}
            </section>
          )}

          {report.tenants && report.tenants.length > 0 && <TenantTable tenants={report.tenants} />}

          {report.hidden.length > 0 && (
            <details className="group rounded-lg border bg-card">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium">
                {t("system_health.hidden_title", { count: report.hidden.length })}
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="flex flex-col gap-3 border-t p-3">
                {report.hidden.map((finding) => (
                  <SystemHealthFinding
                    key={finding.check}
                    finding={finding}
                    audience={audience}
                    canDismiss={ownReport && hasPermission("system-health.dismiss")}
                    hidden
                    onReport={showReport}
                  />
                ))}
              </div>
            </details>
          )}

          <PassedList passed={report.passed} audience={audience} />
        </>
      )}
    </div>
  );
};

const SeverityTiles: FC<{ report: HealthReport }> = ({ report }) => {
  const { t } = useTranslation();
  const tiles: { key: HealthSeverity | "healthy"; count: number }[] = [
    { key: "critical", count: report.counts.critical },
    { key: "warning", count: report.counts.warning },
    { key: "notice", count: report.counts.notice },
    { key: "healthy", count: report.passed.length },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map(({ key, count }) => {
        const style = TONE_STYLE[key];
        const active = count > 0;
        return (
          <div
            key={key}
            className={cn("flex h-20 items-center gap-3 rounded-lg border p-3", active ? cn(style.border, style.soft) : "bg-card")}
            data-testid={`health-tile-${key}`}
          >
            {active ? (
              <ToneIcon tone={key} className="size-10" iconClassName="size-5" />
            ) : (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <style.icon className="size-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              <dd className="text-2xl font-semibold tabular-nums leading-none">{count}</dd>
              <dt className="mt-1 truncate text-xs text-muted-foreground">{t(`system_health.tiles.${key}`)}</dt>
            </div>
          </div>
        );
      })}
    </dl>
  );
};

const TenantTable: FC<{ tenants: HealthTenant[] }> = ({ tenants }) => {
  const { t } = useTranslation();

  return (
    <section className="rounded-lg border bg-card">
      <h2 className="border-b px-4 py-3 text-sm font-semibold">{t("system_health.tenants_title")}</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">{t("system_health.columns.company")}</th>
              <th className="px-4 py-2 text-right font-medium">{t("system_health.tiles.critical")}</th>
              <th className="px-4 py-2 text-right font-medium">{t("system_health.tiles.warning")}</th>
              <th className="px-4 py-2 text-right font-medium">{t("system_health.tiles.notice")}</th>
              <th className="px-4 py-2 text-right font-medium">{t("system_health.columns.reseller_warnings")}</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((tenant) => (
              <tr key={tenant.company_id} className="border-t">
                <td className="px-4 py-2">
                  <Link href={`/system-health?company_id=${tenant.company_id}`} className="text-primary hover:underline">
                    {tenant.company}
                  </Link>
                </td>
                <CountCell value={tenant.critical} tone="critical" />
                <CountCell value={tenant.warning} tone="warning" />
                <CountCell value={tenant.notice} tone="notice" />
                <CountCell value={tenant.reseller_warnings} tone="warning" />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

const CountCell: FC<{ value: number; tone: HealthSeverity }> = ({ value, tone }) => (
  <td className="px-4 py-2 text-right tabular-nums">
    {value > 0 ? <TonePill tone={tone}>{value}</TonePill> : <span className="text-muted-foreground">0</span>}
  </td>
);

const PassedList: FC<{ passed: string[]; audience: HealthAudience }> = ({ passed, audience }) => {
  const { t, i18n } = useTranslation();
  if (passed.length === 0) return null;

  return (
    <details className="group rounded-lg border bg-card" data-testid="health-passed">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium">
        <span className="flex items-center gap-2">
          <ToneIcon tone="healthy" className="size-5" iconClassName="size-3" />
          {t("system_health.passed_title", { count: passed.length })}
        </span>
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="grid gap-2 border-t p-4 text-sm sm:grid-cols-2">
        {passed.map((check) => (
          <li key={check} className="flex items-start gap-2">
            <ToneIcon tone="healthy" className="mt-0.5 size-4" iconClassName="size-2.5" />
            {t(checkTextKey((key) => i18n.exists(key), check, "passed", audience))}
          </li>
        ))}
      </ul>
    </details>
  );
};

export default SystemHealthView;
