import { Info, ShieldAlert, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";

/**
 * System health report as the API sends it (GET /system-health). The text of each problem lives in
 * the language files under `system_health.checks.{check}`; the API sends only the check key, the
 * numbers that fill the text, and the affected rows.
 */
export type HealthSeverity = "critical" | "warning" | "notice";
export type HealthAudience = "platform" | "company" | "reseller";
export type HealthCell = string | number | null;

export type HealthFinding = {
  check: string;
  severity: HealthSeverity;
  params: Record<string, HealthCell>;
  columns: string[];
  rows: Record<string, HealthCell>[];
  total: number;
  dismissable: boolean;
};

export type HealthCounts = Record<HealthSeverity, number>;

export type HealthTenant = {
  company_id: number;
  company: string;
  critical: number;
  warning: number;
  notice: number;
  reseller_warnings: number;
  ran_at: string | null;
};

export type HealthReport = {
  audience: HealthAudience;
  company_id: number | null;
  reseller_id: number | null;
  ran_at: string | null;
  duration_ms: number;
  counts: HealthCounts;
  findings: HealthFinding[];
  hidden: HealthFinding[];
  passed: string[];
  tenants?: HealthTenant[];
};

export type HealthSummary = {
  audience: HealthAudience;
  ran_at: string | null;
  counts: HealthCounts;
  top: Pick<HealthFinding, "check" | "severity" | "params">[];
};

export const HEALTH_REPORT_KEY = ["system-health", "report"] as const;
export const HEALTH_SUMMARY_KEY = ["system-health", "summary"] as const;

export const SEVERITIES: HealthSeverity[] = ["critical", "warning", "notice"];

export type HealthTone = HealthSeverity | "healthy";

/** Colours from the theme tokens: red, yellow, blue, and green for passed. */
export const TONE_STYLE: Record<HealthTone, { icon: LucideIcon; text: string; soft: string; border: string; solid: string }> = {
  critical: {
    icon: ShieldAlert,
    text: "text-destructive",
    soft: "bg-destructive/10",
    border: "border-destructive/40",
    solid: "bg-destructive text-destructive-foreground",
  },
  warning: {
    // --warning is a pale surface in the light theme (dark in the dark one); its foreground reads on it.
    icon: TriangleAlert,
    text: "text-warning-foreground",
    soft: "bg-warning/70",
    border: "border-warning-foreground/30",
    solid: "bg-warning text-warning-foreground",
  },
  notice: {
    icon: Info,
    text: "text-info",
    soft: "bg-info/10",
    border: "border-info/40",
    solid: "bg-info text-info-foreground",
  },
  healthy: {
    icon: ShieldCheck,
    text: "text-success",
    soft: "bg-success/10",
    border: "border-success/40",
    solid: "bg-success text-success-foreground",
  },
};

/** The badge colour: the most urgent open problem, or healthy. */
export function healthTone(counts: HealthCounts | undefined): HealthTone {
  if (!counts) return "healthy";
  return SEVERITIES.find((severity) => counts[severity] > 0) ?? "healthy";
}

export function openCount(counts: HealthCounts | undefined): number {
  return counts ? counts.critical + counts.warning + counts.notice : 0;
}

/**
 * Where "Go to fix" leads, by check and by who reads the report. null: nothing this login can open
 * fixes it (a reseller asks its provider), so the card says what to ask instead.
 */
const FIX_LINKS: Record<string, Partial<Record<HealthAudience, string>>> = {
  platform_permissions: { platform: "/roles", company: "/roles" },
  company_features_on_resellers: { platform: "/roles" },
  reseller_cannot_collect: { company: "/funds" },
  reseller_owner_locked: { company: "/resellers", reseller: "/staffs" },
  clients_without_termination_date: { company: "/clients", reseller: "/clients" },
  sms_setup: { company: "/roles" },
  auto_inactive_off: { company: "/settings/general" },
  overdue_clients_active: { company: "/clients", reseller: "/clients" },
  past_termination_date: { company: "/clients", reseller: "/clients" },
  automatic_sms_off: { reseller: "/settings/sms" },
};

export function fixHref(check: string, audience: HealthAudience): string | null {
  return FIX_LINKS[check]?.[audience] ?? null;
}

/**
 * Translation key of one part of a check's text. A part may be worded for one audience
 * (`title_reseller`); otherwise the shared wording (`title`) is used.
 */
export function checkTextKey(
  exists: (key: string) => boolean,
  check: string,
  part: "title" | "what" | "why" | "todo" | "passed" | "fix",
  audience: HealthAudience,
): string {
  const specific = `system_health.checks.${check}.${part}_${audience}`;
  return exists(specific) ? specific : `system_health.checks.${check}.${part}`;
}

/** The SMS steps a reseller is missing, from the comma list the API sends. */
export function missingSteps(value: HealthCell): string[] {
  return typeof value === "string" && value !== "" ? value.split(",") : [];
}
