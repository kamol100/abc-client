"use client";

import { useCallback, useId, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { useTranslation } from "react-i18next";
import { Building2, Eye, Timer, Users, X } from "lucide-react";
import { DateRangeInput } from "@/components/controls/date-range-input";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import type { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import { useTenantColumns, useTutorialColumns, useViewerColumns } from "@/components/help/admin/video-stats-columns";
import type { TenantStatsRow, TutorialStatsRow, VideoStatsSummary, ViewerStatsRow } from "@/components/help/admin/video-stats-types";
import MyButton from "@/components/my-button";
import PillTabs from "@/components/pill-tabs";
import StatChips, { type StatChip } from "@/components/stat-chips";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { type ApiResponse, type PaginatedApiResponse } from "@/hooks/use-api-query";
import { toApiDateString } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

type StatsTab = "tutorials" | "tenants" | "staff";

const BASE = "platform-help-admin/video-stats";

const searchFilter = (placeholder: string): FieldConfig => ({ type: "text", name: "search", placeholder, watchForFilter: true });
const companyFilter: FieldConfig = {
  type: "dropdown",
  name: "company",
  placeholder: "help.stats.filters.company",
  api: "/dropdown-companies",
  valueMapping: { idKey: "uuid", labelKey: "name" },
};
const TENANT_FILTER: FieldConfig[] = [searchFilter("help.stats.filters.search_tenant"), companyFilter];
const STAFF_FILTER: FieldConfig[] = [searchFilter("help.stats.filters.search_staff"), companyFilter];

/** The open panel fills the page frame so its table scrolls inside; the closed one keeps `hidden`. */
const panelClass = (open: boolean) => cn("min-h-0 flex-1 flex-col", open && "flex");

function dateParam(range: DateRange | undefined): string | null {
  const from = range?.from ? toApiDateString(range.from) : null;
  if (!from) return null;
  const to = range?.to ? toApiDateString(range.to) : null;
  return to ? `${from},${to}` : from;
}

function filterParams(filter: string | null): Record<string, string> {
  return filter ? Object.fromEntries(new URLSearchParams(filter)) : {};
}

/**
 * ISPTIK's tutorial statistics: which help videos tenants and resellers watch, who watches them and
 * for how long. Three tabs share the date range beside them. Picking a tutorial narrows the tenant and
 * staff lists to it; picking a company opens its staff. All three tables stay mounted, so their
 * filters and pages survive a tab switch.
 */
export function HelpVideoStats() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = usePermissions();
  const dateId = useId();
  const canRead = hasPermission("platform-help-admin.video-stats.access");
  const canReadTenants = hasPermission("platform-help-admin.video-stats.tenants");
  const canReadStaff = hasPermission("platform-help-admin.video-stats.viewers");
  const locale = i18n.language === "bn" ? "bn" : "en";

  const [tab, setTab] = useState<StatsTab>("tutorials");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [tutorial, setTutorial] = useState<{ id: string; title: string } | null>(null);
  const [tenantFilter, setTenantFilter] = useState<string | null>(null);
  const [staffFilter, setStaffFilter] = useState<string | null>(null);
  const [company, setCompany] = useState<{ uuid: string; name: string } | null>(null);

  const shared = useMemo<Record<string, string>>(() => {
    const date = dateParam(dateRange);
    const params: Record<string, string> = {};
    if (date) params.date = date;
    return params;
  }, [dateRange]);
  const narrowed = useMemo<Record<string, string>>(() => ({ ...shared, ...(tutorial ? { article: tutorial.id } : {}) }), [shared, tutorial]);

  const tutorials = useApiQuery<ApiResponse<{ summary: VideoStatsSummary; tutorials: TutorialStatsRow[] }>>({
    queryKey: [BASE],
    url: BASE,
    params: { ...shared, locale },
    pagination: false,
    enabled: canRead,
  });
  const tenants = useApiQuery<PaginatedApiResponse<TenantStatsRow>>({
    queryKey: [`${BASE}/tenants`],
    url: `${BASE}/tenants`,
    params: { ...narrowed, ...filterParams(tenantFilter) },
    enabled: canReadTenants,
  });
  const staffParams = useMemo(() => {
    const params: Record<string, string> = { ...narrowed, ...filterParams(staffFilter) };
    if (company && !params.company) params.company = company.uuid;
    return params;
  }, [company, narrowed, staffFilter]);
  const staff = useApiQuery<PaginatedApiResponse<ViewerStatsRow>>({
    queryKey: [`${BASE}/viewers`],
    url: `${BASE}/viewers`,
    params: staffParams,
    enabled: canReadStaff,
  });

  const pickTutorial = useCallback((row: TutorialStatsRow) => {
    setTutorial({ id: row.id, title: row.title });
    setTab(canReadStaff ? "staff" : "tenants");
  }, [canReadStaff]);
  const pickCompany = useCallback((row: TenantStatsRow) => {
    if (!row.company_uuid) return;
    setCompany({ uuid: row.company_uuid, name: row.company_name ?? "" });
    setTab("staff");
  }, []);

  const tutorialColumns = useTutorialColumns(tutorial?.id ?? null, pickTutorial);
  const tenantColumns = useTenantColumns(pickCompany);
  const staffColumns = useViewerColumns();

  const summary = tutorials.data?.data?.summary;
  const chips: StatChip[] = [
    { key: "viewers", label: "help.stats.summary.viewers", icon: Users, format: "count", amount: summary?.viewers ?? 0 },
    { key: "tenants", label: "help.stats.summary.tenants", icon: Building2, format: "count", amount: summary?.tenants ?? 0 },
    { key: "views", label: "help.stats.summary.views", icon: Eye, format: "count", amount: summary?.views ?? 0 },
    { key: "minutes", label: "help.stats.summary.minutes", icon: Timer, format: "count", amount: Math.round((summary?.watched_seconds ?? 0) / 60) },
  ];

  const tabs = useMemo(() => [
    { value: "tutorials", label: t("help.stats.tabs.tutorials") },
    ...(canReadTenants ? [{ value: "tenants", label: t("help.stats.tabs.tenants") }] : []),
    ...(canReadStaff ? [{ value: "staff", label: t("help.stats.tabs.staff") }] : []),
  ] as { value: StatsTab; label: string }[], [canReadStaff, canReadTenants, t]);

  if (!canRead) return <p role="alert">{t("platform_support.errors.forbidden")}</p>;

  const narrowedBy = tutorial ? t("help.stats.for_tutorial", { title: tutorial.title }) : null;
  const tutorialToolbar: DataTableToolbarConfig = { title: t("help.stats.popular_title"), features: { columns: true, layoutToggle: false } };
  const tenantToolbar: DataTableToolbarConfig = {
    title: narrowedBy ?? t("help.stats.tenants_title"),
    page: null,
    features: { columns: true, layoutToggle: false, filter: { filter: TENANT_FILTER } },
  };
  const staffToolbar: DataTableToolbarConfig = {
    title: narrowedBy ?? (company ? t("help.stats.staff_of", { company: company.name }) : t("help.stats.staff_title")),
    page: null,
    features: { columns: true, layoutToggle: false, filter: { filter: STAFF_FILTER } },
  };

  return (
    <div className="space-y-4 pl-0.5">
      <StatChips items={chips} isLoading={tutorials.isLoading} />
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <PillTabs label={t("help.stats.tabs.label")} value={tab} items={tabs} onChange={setTab} />
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
          {/* The picked tutorial or company, with a way back to everyone. Fixed height, so the row never jumps. */}
          {(tutorial || company) && (
            <MyButton type="button" variant="outline" className="h-9 max-w-full"
              onClick={() => { setTutorial(null); setCompany(null); }}
              aria-label={t("help.stats.clear_pick")}>
              <X aria-hidden className="size-4" />
              <span className="truncate">{tutorial?.title ?? company?.name}</span>
            </MyButton>
          )}
          <div className="w-full min-w-0 sm:w-64">
            <DateRangeInput
              id={dateId}
              value={dateRange}
              onChange={setDateRange}
              onClear={() => setDateRange(undefined)}
              placeholder={t("help.stats.filters.date")}
              clearable
              hideIconWhenSelected={false}
            />
          </div>
        </div>
      </div>
      <div role="tabpanel" aria-label={t("help.stats.tabs.tutorials")} hidden={tab !== "tutorials"} className={panelClass(tab === "tutorials")}>
        <DataTable<TutorialStatsRow, unknown>
          data={tutorials.data?.data?.tutorials ?? []}
          columns={tutorialColumns}
          toolbar={tutorialToolbar}
          isLoading={tutorials.isLoading}
          isFetching={tutorials.isFetching}
          error={tutorials.error}
          emptyMessage="help.stats.empty_tutorials"
          getRowId={(row) => row.id}
          queryKey={BASE}
        />
      </div>
      {canReadTenants && (
        <div role="tabpanel" aria-label={t("help.stats.tabs.tenants")} hidden={tab !== "tenants"} className={panelClass(tab === "tenants")}>
          <DataTable<TenantStatsRow, unknown>
            data={tenants.data?.data?.data ?? []}
            columns={tenantColumns}
            toolbar={tenantToolbar}
            setFilter={setTenantFilter}
            pagination={tenants.data?.data?.pagination}
            setCurrentPage={tenants.setCurrentPage}
            isLoading={tenants.isLoading}
            isFetching={tenants.isFetching}
            error={tenants.error}
            emptyMessage="help.stats.empty"
            getRowId={(row) => row.key}
            queryKey={`${BASE}/tenants`}
          />
        </div>
      )}
      {canReadStaff && (
        <div role="tabpanel" aria-label={t("help.stats.tabs.staff")} hidden={tab !== "staff"} className={panelClass(tab === "staff")}>
          <DataTable<ViewerStatsRow, unknown>
            data={staff.data?.data?.data ?? []}
            columns={staffColumns}
            toolbar={staffToolbar}
            setFilter={setStaffFilter}
            pagination={staff.data?.data?.pagination}
            setCurrentPage={staff.setCurrentPage}
            isLoading={staff.isLoading}
            isFetching={staff.isFetching}
            error={staff.error}
            emptyMessage="help.stats.empty"
            getRowId={(row) => row.key}
            queryKey={`${BASE}/viewers`}
          />
        </div>
      )}
    </div>
  );
}
