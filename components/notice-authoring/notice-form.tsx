"use client";

import Card from "@/components/card";
import FormBuilder from "@/components/form-builder/form-builder";
import type { FieldConfig, FormFieldConfig } from "@/components/form-builder/types";
import { VisibleFormField } from "@/components/form-builder/layout/visible-field";
import { FormLoader } from "@/components/loader";
import { NoticeLivePreview } from "@/components/notice-authoring/notice-live-preview";
import { NoticeReachPreview } from "@/components/notice-authoring/notice-reach-preview";
import { noticeFormFields } from "@/components/notice-authoring/notice-form-schema";
import {
  NEW_NOTICE_VALUES,
  NoticeFormSchema,
  noticeFormValues,
  toNoticePayload,
  type NoticeAuthorConfig,
  type NoticeFormValues,
  type NoticeRow,
} from "@/components/notice-authoring/notice-authoring-type";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import type { FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";

export const NOTICE_LIST_QUERY_KEY = "notice-authoring";

interface NoticeFormProps {
  author: NoticeAuthorConfig;
  mode?: "create" | "edit";
  /** Edit: the notice uuid. */
  id?: string;
}

/** Full page compose form: message, who sees it, how and when, with the reach and a live preview. */
export function NoticeForm({ author, mode = "create", id }: NoticeFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { hasPermission } = usePermissions();

  const notice = useApiQuery<ApiResponse<NoticeRow>>({
    queryKey: [NOTICE_LIST_QUERY_KEY, author.api, "show", id],
    url: `${author.api}/${id}`,
    pagination: false,
    enabled: mode === "edit" && Boolean(id),
  });
  const row = notice.data?.data ?? null;

  // Publishing on save needs the publish permission; a published notice stays published.
  const canPublish = hasPermission(`${author.api}.publish`) && (mode === "create" || row?.status === "draft");
  const fields = useMemo(
    () => noticeFormFields(author, { canPublish, canSms: hasPermission("sms-send.access") }),
    [author, canPublish, hasPermission],
  );
  const data = useMemo(
    () => (mode === "edit" ? (row ? noticeFormValues(row) : undefined) : { ...NEW_NOTICE_VALUES, publish: canPublish }),
    [mode, row, canPublish],
  );

  if (mode === "edit" && !data) return <FormLoader />;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{t(mode === "create" ? "notice_authoring.create_title" : "notice_authoring.edit_title")}</h1>
        <p className="text-sm text-muted-foreground">{t(`notice_authoring.compose_description.${author.kind}`)}</p>
      </div>
      <FormBuilder
        formSchema={fields}
        schema={NoticeFormSchema}
        api={`/${author.api}`}
        mode={mode}
        data={data}
        hydrateOnEdit="never"
        queryKey={NOTICE_LIST_QUERY_KEY}
        fullPage
        actionButtonClass="justify-end"
        submitTitle="notice_authoring.save"
        transformPayload={(values: FieldValues) => toNoticePayload(values as NoticeFormValues, author.kind)}
        onSuccess={() => router.push(author.basePath)}
        onClose={() => router.push(author.basePath)}
      >
        {(renderField) => <NoticeFormLayout author={author} fields={fields} renderField={renderField} />}
      </FormBuilder>
    </div>
  );
}

function NoticeFormLayout({
  author,
  fields,
  renderField,
}: {
  author: NoticeAuthorConfig;
  fields: FieldConfig[];
  renderField: (field: FormFieldConfig) => ReactNode;
}) {
  const { t } = useTranslation();
  const byName = useMemo(() => new Map(fields.map((field) => [field.name, field])), [fields]);
  // A custom layout places each field itself, so it applies `permission` and `visibleWhen` here.
  const field = (name: string) => {
    const config = byName.get(name);
    return config ? <VisibleFormField field={config}>{renderField(config)}</VisibleFormField> : null;
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <Section title="notice_authoring.sections.message">
          <div className="grid gap-4 sm:grid-cols-2">
            {field("title_en")}
            {field("title_bn")}
            {field("body_en")}
            {field("body_bn")}
            {field("cta_label_en")}
            {field("cta_label_bn")}
            <div className="sm:col-span-2">{field("cta_url")}</div>
            {byName.get("image")?.permission === false ? null : <div className="sm:col-span-2">{field("image")}</div>}
            <div className="sm:col-span-2">{field("severity")}</div>
          </div>
        </Section>

        <Section title="notice_authoring.sections.audience">
          <div className="grid gap-4">
            {field("audience")}
            {field("target_ids")}
            <div className="grid gap-4 sm:grid-cols-3">
              {field("zone_ids")}
              {field("package_ids")}
              {field("network_ids")}
            </div>
            {field("include_reseller_clients")}
            {field("staff_scope")}
            {field("staff_permission")}
            {field("subscription_states")}
            <NoticeReachPreview author={author} />
          </div>
        </Section>

        <Section title="notice_authoring.sections.display">
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {field("show_banner")}
              {field("scroll_long_text")}
              {field("show_board")}
              {field("show_popup")}
            </div>
            {field("popup_frequency")}
            <div className="grid gap-3 sm:grid-cols-2">
              {field("dismissible")}
              {field("requires_ack")}
              {field("pinned")}
              {field("push")}
              {field("sms")}
            </div>
            {field("blocks_dashboard")}
            <div className="grid gap-4 sm:grid-cols-4">
              {field("starts_on")}
              {field("starts_time")}
              {field("ends_on")}
              {field("ends_time")}
            </div>
            <p className="text-xs text-muted-foreground">{t("notice_authoring.window_hint")}</p>
            {field("publish")}
          </div>
        </Section>
      </div>
      <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
        <NoticeLivePreview author={author} />
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <Card className="flex flex-col gap-4 p-4">
      <h2 className="text-sm font-semibold">{t(title)}</h2>
      {children}
    </Card>
  );
}
