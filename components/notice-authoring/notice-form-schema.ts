import { createElement } from "react";
import type { FieldConfig, FieldRule } from "@/components/form-builder/types";
import { NoticeImageField } from "@/components/notice-authoring/notice-image-field";
import {
  isClientAudience,
  isStaffAudience,
  NOTICE_SEVERITIES,
  POPUP_FREQUENCIES,
  STAFF_SCOPES,
  SUBSCRIPTION_STATES,
  targetChoiceType,
  type NoticeAuthorConfig,
} from "@/components/notice-authoring/notice-authoring-type";

const staffOnly: FieldRule = { field: "audience", when: isStaffAudience };
const clientsOnly: FieldRule = { field: "audience", when: isClientAudience };
const withTargets: FieldRule = { field: "audience", when: (value) => targetChoiceType(value) !== null };
const clientGroup: FieldRule = { field: "audience", equals: "client_group" };

/** A hidden switch is written back as false, never null (the API wants a boolean). */
const off = { resetValue: false } as const;

const choice = (author: NoticeAuthorConfig, type: string) => `/${author.api}/options/${type}`;

/**
 * The compose form's fields for one author. Platform-only (state filter, dashboard lock) and
 * company-only (reseller clients) fields are left out for the others, as the API refuses them.
 */
export function noticeFormFields(author: NoticeAuthorConfig, opts: { canPublish: boolean; canSms: boolean }): FieldConfig[] {
  const platform = author.kind === "platform";

  return [
    // 1. Message
    { type: "text", name: "title_en", label: { labelText: "notice_authoring.fields.title_en", mandatory: true } },
    { type: "text", name: "title_bn", label: { labelText: "notice_authoring.fields.title_bn" } },
    { type: "textarea", name: "body_en", rows: 4, label: { labelText: "notice_authoring.fields.body_en", mandatory: true } },
    { type: "textarea", name: "body_bn", rows: 4, label: { labelText: "notice_authoring.fields.body_bn" } },
    { type: "text", name: "cta_label_en", label: { labelText: "notice_authoring.fields.cta_label_en" } },
    { type: "text", name: "cta_label_bn", label: { labelText: "notice_authoring.fields.cta_label_bn" } },
    {
      type: "text",
      name: "cta_url",
      label: { labelText: "notice_authoring.fields.cta_url", tooltip: "notice_authoring.fields.cta_url_hint" },
      placeholder: "notice_authoring.fields.cta_url_placeholder",
    },
    {
      // A picture is the platform's alone; the API refuses it from a company or a reseller.
      type: "custom",
      name: "image",
      sourceKeys: ["image"],
      permission: platform,
      render: ({ name }) => createElement(NoticeImageField, { name, api: author.api }),
    },
    {
      type: "radio",
      name: "severity",
      direction: "row",
      label: { labelText: "notice_authoring.fields.severity", mandatory: true },
      options: NOTICE_SEVERITIES.map((value) => ({ value, label: `notice_authoring.severity.${value}` })),
    },

    // 2. Who sees it
    {
      type: "radio",
      name: "audience",
      direction: "row",
      label: { labelText: "notice_authoring.fields.audience", mandatory: true },
      options: author.audiences.map((value) => ({ value, label: `notice_authoring.audience.${author.kind}.${value}` })),
      onChange: { set: { target_ids: [] } },
    },
    {
      type: "dropdown",
      name: "target_ids",
      isMulti: true,
      isSearchable: true,
      label: { labelText: "notice_authoring.fields.targets", mandatory: true },
      valueMapping: { idKey: "id", labelKey: "name" },
      dependsOn: {
        field: "audience",
        buildApi: (audience) => choice(author, targetChoiceType(audience) ?? "companies"),
        resetOnChange: true,
        isSet: (audience) => targetChoiceType(audience) !== null,
      },
      visibleWhen: { ...withTargets, resetValue: null },
    },
    ...(["zone_ids", "package_ids", "network_ids"] as const).map(
      (name): FieldConfig => ({
        type: "dropdown",
        name,
        isMulti: true,
        isSearchable: true,
        label: { labelText: `notice_authoring.fields.${name}` },
        placeholder: "notice_authoring.fields.any",
        api: choice(author, name.replace("_ids", "s")),
        valueMapping: { idKey: "id", labelKey: "name" },
        visibleWhen: { ...clientGroup, resetValue: null },
      }),
    ),
    {
      type: "checkbox",
      name: "include_reseller_clients",
      single: true,
      label: { labelText: "notice_authoring.fields.include_reseller_clients", tooltip: "notice_authoring.fields.include_reseller_clients_hint" },
      permission: author.kind === "company",
      visibleWhen: { ...clientsOnly, ...off },
    },
    {
      type: "radio",
      name: "staff_scope",
      direction: "row",
      label: { labelText: "notice_authoring.fields.staff_scope" },
      options: STAFF_SCOPES.map((value) => ({ value, label: `notice_authoring.staff_scope.${value}` })),
      visibleWhen: { ...staffOnly, resetValue: "all" },
    },
    {
      type: "text",
      name: "staff_permission",
      label: { labelText: "notice_authoring.fields.staff_permission", mandatory: true },
      placeholder: "notice_authoring.fields.staff_permission_placeholder",
      visibleWhen: { all: [staffOnly, { field: "staff_scope", equals: "permission" }], resetValue: "" },
    },
    {
      type: "checkbox",
      name: "subscription_states",
      direction: "row",
      label: { labelText: "notice_authoring.fields.subscription_states", tooltip: "notice_authoring.fields.subscription_states_hint" },
      options: SUBSCRIPTION_STATES.map((value) => ({ value, label: `subscription.state.${value}` })),
      permission: platform,
      visibleWhen: { ...staffOnly, resetValue: null },
    },

    // 3. How and when
    { type: "checkbox", name: "show_banner", single: true, label: { labelText: "notice_authoring.fields.show_banner" } },
    {
      type: "checkbox",
      name: "scroll_long_text",
      single: true,
      label: { labelText: "notice_authoring.fields.scroll_long_text", tooltip: "notice_authoring.fields.scroll_long_text_hint" },
      visibleWhen: { field: "show_banner", equals: true, ...off },
    },
    { type: "checkbox", name: "show_board", single: true, label: { labelText: "notice_authoring.fields.show_board" } },
    { type: "checkbox", name: "show_popup", single: true, label: { labelText: "notice_authoring.fields.show_popup" } },
    {
      type: "radio",
      name: "popup_frequency",
      direction: "row",
      label: { labelText: "notice_authoring.fields.popup_frequency" },
      options: POPUP_FREQUENCIES.map((value) => ({ value, label: `notice_authoring.popup_frequency.${value}` })),
      visibleWhen: { field: "show_popup", equals: true, resetValue: "once" },
    },
    { type: "checkbox", name: "dismissible", single: true, label: { labelText: "notice_authoring.fields.dismissible" } },
    {
      type: "checkbox",
      name: "requires_ack",
      single: true,
      label: { labelText: "notice_authoring.fields.requires_ack", tooltip: "notice_authoring.fields.requires_ack_hint" },
      visibleWhen: { ...staffOnly, ...off },
    },
    { type: "checkbox", name: "pinned", single: true, label: { labelText: "notice_authoring.fields.pinned" } },
    { type: "checkbox", name: "push", single: true, label: { labelText: "notice_authoring.fields.push" } },
    {
      type: "checkbox",
      name: "sms",
      single: true,
      label: { labelText: "notice_authoring.fields.sms", tooltip: "notice_authoring.fields.sms_hint" },
      permission: !platform && opts.canSms,
      visibleWhen: { ...clientsOnly, ...off },
    },
    {
      type: "checkbox",
      name: "blocks_dashboard",
      single: true,
      label: { labelText: "notice_authoring.fields.blocks_dashboard", tooltip: "notice_authoring.fields.blocks_dashboard_hint" },
      permission: platform,
      visibleWhen: { ...staffOnly, ...off },
    },
    { type: "date", name: "starts_on", label: { labelText: "notice_authoring.fields.starts_on" } },
    { type: "time", name: "starts_time", label: { labelText: "notice_authoring.fields.starts_time" } },
    { type: "date", name: "ends_on", label: { labelText: "notice_authoring.fields.ends_on" } },
    { type: "time", name: "ends_time", label: { labelText: "notice_authoring.fields.ends_time" } },
    {
      type: "switch",
      name: "publish",
      label: { labelText: "notice_authoring.fields.publish", tooltip: "notice_authoring.fields.publish_hint" },
      permission: opts.canPublish,
    },
  ];
}
