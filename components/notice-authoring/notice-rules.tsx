"use client";

import Card from "@/components/card";
import FormBuilder from "@/components/form-builder/form-builder";
import type { FieldConfig } from "@/components/form-builder/types";
import MyButton from "@/components/my-button";
import { MyDrawer } from "@/components/my-drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { NoticeMark } from "@/components/notices/notice-mark";
import { NOTICE_SEVERITIES, POPUP_FREQUENCIES } from "@/components/notice-authoring/notice-authoring-type";
import type { NoticeSeverity } from "@/components/notices/notice-types";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";
import { useId, useState } from "react";
import type { FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

export const NOTICE_RULES_QUERY_KEY = "notice-rules";
export const RENEWAL_REMINDER = "renewal_reminder";
export const EXPIRED_RULE = "expired";
export const NOTICE_PLACEHOLDERS = ["{plan}", "{days}", "{end_date}", "{grace_end}", "{amount_due}", "{pay_link}"];

export interface NoticeRuleRow {
  key: string;
  enabled: boolean;
  severity: NoticeSeverity;
  show_banner: boolean;
  show_board: boolean;
  show_popup: boolean;
  popup_frequency: string;
  dismissible: boolean;
  requires_ack: boolean;
  blocks_dashboard: boolean;
  push: boolean;
  reminder_days: number[] | null;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  cta_label_en: string | null;
  cta_label_bn: string | null;
  receiving_now: number;
}

/** Automatic subscription notices: one card per rule, the expired lock setting, and the edit drawer. */
export function NoticeRules() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("platform-notices.rules");
  const [editing, setEditing] = useState<NoticeRuleRow | null>(null);
  const rules = useApiQuery<ApiResponse<NoticeRuleRow[]>>({
    queryKey: [NOTICE_RULES_QUERY_KEY],
    url: "notice-rules",
    pagination: false,
  });
  const list = rules.data?.data ?? [];
  const expired = list.find((rule) => rule.key === EXPIRED_RULE);

  return (
    <div className="flex flex-col gap-4" data-testid="notice-rules">
      <div>
        <h1 className="text-xl font-semibold">{t("notice_authoring.rules.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("notice_authoring.rules.description")}</p>
      </div>

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{t("notice_authoring.rules.timeline_title")}</h2>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(["active", "reminder", "end", "grace", "grace_last", "expired"] as const).map((step, index) => (
            <li key={step} className="flex flex-col gap-1.5">
              <span
                aria-hidden
                className={cn("h-1.5 rounded-full", index === 0 ? "bg-muted" : index < 3 ? "bg-warning-foreground/60" : "bg-destructive")}
              />
              <span className="text-sm font-medium">{t(`notice_authoring.rules.timeline.${step}.label`)}</span>
              <span className="text-xs text-muted-foreground">{t(`notice_authoring.rules.timeline.${step}.note`)}</span>
            </li>
          ))}
        </ol>
      </Card>

      <ExpiredLockCard rule={expired ?? null} disabled={!canEdit} loading={rules.isLoading} />

      <div className="flex flex-col gap-3">
        {rules.isLoading
          ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-32 w-full rounded-lg" />)
          : list.map((rule) => <NoticeRuleCard key={rule.key} rule={rule} canEdit={canEdit} onEdit={() => setEditing(rule)} />)}
      </div>

      <p className="text-xs text-muted-foreground">
        {t("notice_authoring.rules.placeholders_note", { list: NOTICE_PLACEHOLDERS.join(" ") })}
      </p>

      <NoticeRuleDrawer rule={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function useRuleUpdate(key: string) {
  return useApiMutation<NoticeRuleRow, Record<string, unknown>>({
    url: `/notice-rules/${key}`,
    method: "PUT",
    invalidateKeys: NOTICE_RULES_QUERY_KEY,
    successMessage: "notice_authoring.rules.saved",
  });
}

/** The platform default when an account's subscription has expired: banner only, or the full page lock. */
function ExpiredLockCard({ rule, disabled, loading }: { rule: NoticeRuleRow | null; disabled: boolean; loading: boolean }) {
  const { t } = useTranslation();
  const update = useRuleUpdate(EXPIRED_RULE);
  const locked = rule?.blocks_dashboard === true;
  const id = useId();

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-sm font-semibold">{t("notice_authoring.rules.expired_title")}</h2>
      <div role="radiogroup" aria-label={t("notice_authoring.rules.expired_title")} className="grid gap-2 sm:grid-cols-2">
        {([false, true] as const).map((lock) => {
          const selected = !loading && locked === lock;
          return (
            <button
              key={String(lock)}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-labelledby={`${id}-${lock}-label`}
              aria-describedby={`${id}-${lock}-hint`}
              disabled={disabled || loading || update.isPending}
              onClick={() => {
                if (!selected) update.mutate({ blocks_dashboard: lock });
              }}
              className={cn(
                "flex flex-col gap-1 rounded-md border p-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-70",
                selected ? "border-primary ring-1 ring-primary" : "hover:bg-muted/50",
              )}
            >
              <span id={`${id}-${lock}-label`} className="font-medium">{t(lock ? "notice_authoring.rules.lock" : "notice_authoring.rules.banner_only")}</span>
              <span id={`${id}-${lock}-hint`} className="text-xs text-muted-foreground">{t(lock ? "notice_authoring.rules.lock_hint" : "notice_authoring.rules.banner_only_hint")}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{t("notice_authoring.rules.expired_note")}</p>
    </Card>
  );
}

function NoticeRuleCard({ rule, canEdit, onEdit }: { rule: NoticeRuleRow; canEdit: boolean; onEdit: () => void }) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const update = useRuleUpdate(rule.key);
  const places = [
    rule.show_banner ? t("notice_authoring.summary.banner") : null,
    rule.show_board ? t("notice_authoring.summary.board") : null,
    rule.show_popup ? t("notice_authoring.summary.popup") : null,
  ].filter(Boolean);

  return (
    <Card className="flex flex-wrap items-start gap-4 p-4" data-testid={`notice-rule-${rule.key}`}>
      <NoticeMark severity={rule.severity} className="size-9" />
      <div className="flex min-w-0 flex-[999_1_24rem] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">{t(`notice_authoring.rules.names.${rule.key}`)}</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {rule.key === RENEWAL_REMINDER
              ? t("notice_authoring.rules.when.renewal_reminder", { days: (rule.reminder_days ?? []).join(", ") })
              : t(`notice_authoring.rules.when.${rule.key}`)}
          </span>
        </div>
        <div className="rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs leading-relaxed">
          <span className="font-semibold">{language === "bn" ? rule.title_bn : rule.title_en}</span>
          {" — "}
          {language === "bn" ? rule.body_bn : rule.body_en}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            {t("notice_authoring.rules.shown_as")}: <b className="text-foreground">{places.join(" + ") || "—"}</b>
          </span>
          <span>
            {t("notice_authoring.rules.receiving_now")}: <b className="text-foreground">{rule.receiving_now}</b>
          </span>
        </div>
      </div>
      <div className="flex flex-1 basis-40 items-center justify-end gap-3">
        {canEdit ? <MyButton icon={false} variant="outline" title="notice_authoring.rules.edit" onClick={onEdit} /> : null}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <Switch
            checked={rule.enabled}
            disabled={!canEdit || update.isPending}
            onCheckedChange={(enabled) => update.mutate({ enabled })}
            aria-label={t(`notice_authoring.rules.names.${rule.key}`)}
          />
          <span className="w-8">{t(rule.enabled ? "notice_authoring.rules.on" : "notice_authoring.rules.off")}</span>
        </label>
      </div>
    </Card>
  );
}

const NO_HTML = /<\s*[a-z/!?]/i;
const ruleText = (max: number) =>
  z
    .string()
    .min(1, { message: "notice_authoring.errors.required" })
    .max(max, { message: "notice_authoring.errors.too_long" })
    .refine((value) => !NO_HTML.test(value), { message: "notice_authoring.errors.no_html" });
const flag = z.preprocess((value) => value === true, z.boolean());

export const NoticeRuleFormSchema = z.object({
  title_en: ruleText(191),
  title_bn: ruleText(191),
  body_en: ruleText(2000),
  body_bn: ruleText(2000),
  cta_label_en: z.string().max(60).optional().nullable(),
  cta_label_bn: z.string().max(60).optional().nullable(),
  severity: z.enum(["info", "success", "warning", "critical"]),
  popup_frequency: z.enum(POPUP_FREQUENCIES),
  show_banner: flag,
  show_board: flag,
  show_popup: flag,
  dismissible: flag,
  requires_ack: flag,
  push: flag,
  reminder_days: z
    .string()
    .optional()
    .nullable()
    .refine((value) => !value || parseReminderDays(value) !== null, { message: "notice_authoring.errors.reminder_days" }),
});

/** "7, 3, 1" → [7, 3, 1]; null when a part is not a whole number from 1 to 60. */
export function parseReminderDays(value: string): number[] | null {
  const parts = value.split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0 || parts.length > 10) return null;
  const days = parts.map(Number);
  if (days.some((day) => !Number.isInteger(day) || day < 1 || day > 60)) return null;
  return [...new Set(days)].sort((a, b) => b - a);
}

function ruleFields(rule: NoticeRuleRow): FieldConfig[] {
  return [
    { type: "text", name: "title_en", className: "sm:col-span-2", label: { labelText: "notice_authoring.fields.title_en", mandatory: true } },
    { type: "text", name: "title_bn", className: "sm:col-span-2", label: { labelText: "notice_authoring.fields.title_bn", mandatory: true } },
    { type: "textarea", name: "body_en", rows: 3, className: "sm:col-span-2", label: { labelText: "notice_authoring.fields.body_en", mandatory: true } },
    { type: "textarea", name: "body_bn", rows: 3, className: "sm:col-span-2", label: { labelText: "notice_authoring.fields.body_bn", mandatory: true } },
    { type: "text", name: "cta_label_en", label: { labelText: "notice_authoring.fields.cta_label_en" } },
    { type: "text", name: "cta_label_bn", label: { labelText: "notice_authoring.fields.cta_label_bn" } },
    {
      type: "radio",
      name: "severity",
      direction: "row",
      className: "sm:col-span-2",
      label: { labelText: "notice_authoring.fields.severity" },
      options: NOTICE_SEVERITIES.map((value) => ({ value, label: `notice_authoring.severity.${value}` })),
    },
    { type: "checkbox", name: "show_banner", single: true, label: { labelText: "notice_authoring.fields.show_banner" } },
    { type: "checkbox", name: "show_board", single: true, label: { labelText: "notice_authoring.fields.show_board" } },
    { type: "checkbox", name: "show_popup", single: true, label: { labelText: "notice_authoring.fields.show_popup" } },
    { type: "checkbox", name: "dismissible", single: true, label: { labelText: "notice_authoring.fields.dismissible_rule" } },
    { type: "checkbox", name: "requires_ack", single: true, label: { labelText: "notice_authoring.fields.requires_ack" } },
    { type: "checkbox", name: "push", single: true, label: { labelText: "notice_authoring.fields.push" } },
    {
      type: "radio",
      name: "popup_frequency",
      direction: "row",
      className: "sm:col-span-2",
      label: { labelText: "notice_authoring.fields.popup_frequency" },
      options: POPUP_FREQUENCIES.map((value) => ({ value, label: `notice_authoring.popup_frequency.${value}` })),
    },
    {
      type: "text",
      name: "reminder_days",
      className: "sm:col-span-2",
      label: { labelText: "notice_authoring.fields.reminder_days", tooltip: "notice_authoring.fields.reminder_days_hint" },
      permission: rule.key === RENEWAL_REMINDER,
    },
  ];
}

/** Edit one rule's texts and display options. "Reset" puts the default texts back. */
function NoticeRuleDrawer({ rule, onClose }: { rule: NoticeRuleRow | null; onClose: () => void }) {
  const { t } = useTranslation();
  const reset = useApiMutation({
    url: `/notice-rules/${rule?.key ?? ""}/reset`,
    method: "POST",
    invalidateKeys: NOTICE_RULES_QUERY_KEY,
    successMessage: "notice_authoring.rules.reset_done",
    onSuccess: onClose,
  });

  return (
    <MyDrawer
      open={rule !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      side="right"
      size="lg"
      title={rule ? t("notice_authoring.rules.edit_title", { name: t(`notice_authoring.rules.names.${rule.key}`) }) : undefined}
      description={rule ? t("notice_authoring.rules.placeholders", { list: NOTICE_PLACEHOLDERS.join(" ") }) : undefined}
    >
      {rule ? (
        <div className="flex flex-col gap-4 p-4">
          <FormBuilder
            key={rule.key}
            formSchema={ruleFields(rule)}
            schema={NoticeRuleFormSchema}
            api="/notice-rules"
            mode="edit"
            hydrateOnEdit="never"
            data={{ ...rule, id: rule.key, reminder_days: (rule.reminder_days ?? []).join(", ") }}
            grids={2}
            queryKey={NOTICE_RULES_QUERY_KEY}
            submitTitle="notice_authoring.rules.save"
            transformPayload={(values: FieldValues) => {
              const { reminder_days: days, ...rest } = values;
              return rule.key === RENEWAL_REMINDER ? { ...rest, reminder_days: parseReminderDays(String(days ?? "")) ?? [] } : rest;
            }}
            onSuccess={onClose}
            onClose={onClose}
          />
          <MyButton
            icon={false}
            variant="ghost"
            className="self-start"
            title="notice_authoring.rules.reset"
            loading={reset.isPending}
            onClick={() => reset.mutate()}
          />
        </div>
      ) : null}
    </MyDrawer>
  );
}
