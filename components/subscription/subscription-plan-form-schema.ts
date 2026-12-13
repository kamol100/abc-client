import { createElement } from "react";
import SegmentedField from "@/components/form/segmented-field";
import type { FormFieldConfig } from "@/components/form-builder/types";

const PRIVATE_PLAN = { field: "visibility", equals: "private" } as const;

const AUDIENCE_OPTIONS = [
  { label: "subscription.plan.editor.sold_to_company", value: "company" },
  { label: "subscription.plan.editor.sold_to_reseller", value: "reseller" },
];

/**
 * The fields of the plan editor (platform). The editor places them in its sections by name
 * (`subscription-plan-editor.tsx`): the basics, the client slabs, the other limits and the
 * plan card's highlights. Every price is whole taka a month unless it says yearly.
 */
export const SubscriptionPlanFormFieldSchema = (): FormFieldConfig[] => [
  {
    type: "text",
    name: "name",
    label: { labelText: "subscription.plan.editor.name", mandatory: true },
    placeholder: "subscription.plan.editor.name",
  },
  {
    type: "custom",
    name: "audience",
    sourceKeys: ["audience"],
    render: ({ name }) =>
      createElement(SegmentedField, {
        name,
        label: { labelText: "subscription.plan.editor.sold_to" },
        options: AUDIENCE_OPTIONS,
      }),
  },
  {
    type: "dropdown",
    name: "visibility",
    label: { labelText: "subscription.plan.visibility.label", tooltip: "subscription.plan.visibility.hint" },
    placeholder: "subscription.plan.visibility.label",
    defaultValue: "public",
    options: [
      { label: "subscription.plan.editor.visibility_public", value: "public" },
      { label: "subscription.plan.editor.visibility_private", value: "private" },
    ],
  },
  {
    type: "dropdown",
    name: "status",
    label: { labelText: "common.status" },
    placeholder: "common.status",
    defaultValue: "active",
    options: [
      { label: "subscription.plan.editor.status_active", value: "active" },
      { label: "subscription.plan.editor.status_retired", value: "retired" },
    ],
  },
  {
    type: "dropdown",
    name: "audience_companies",
    label: { labelText: "subscription.plan.audience_companies" },
    placeholder: "subscription.plan.audience_companies",
    api: "/dropdown-companies",
    // The plan API names its audience by uuid, not by the numeric id.
    valueMapping: { idKey: "uuid", labelKey: "name" },
    isMulti: true,
    className: "sm:col-span-2 lg:col-span-4",
    visibleWhen: { all: [PRIVATE_PLAN, { field: "audience", equals: "company" }] },
  },
  {
    type: "dropdown",
    name: "audience_resellers",
    label: { labelText: "subscription.plan.audience_resellers" },
    placeholder: "subscription.plan.audience_resellers",
    api: "/subscription-plans/resellers",
    valueMapping: { idKey: "id", labelKey: "name" },
    isMulti: true,
    className: "sm:col-span-2 lg:col-span-4",
    visibleWhen: { all: [PRIVATE_PLAN, { field: "audience", equals: "reseller" }] },
  },
  {
    type: "number",
    name: "grace_days",
    label: { labelText: "subscription.plan.editor.grace_days" },
    placeholder: "0",
  },
  {
    type: "number",
    name: "trial_days",
    label: { labelText: "subscription.plan.editor.trial_days" },
    placeholder: "0",
  },
  {
    type: "number",
    name: "tax_percent",
    label: { labelText: "subscription.plan.editor.tax_percent" },
    placeholder: "0",
    step: "0.01",
  },
  {
    type: "dropdown",
    name: "yearly_mode",
    label: { labelText: "subscription.plan.yearly_mode.label" },
    placeholder: "subscription.plan.yearly_mode.label",
    defaultValue: "ten_months",
    options: [
      { label: "subscription.plan.yearly_mode.ten_months", value: "ten_months" },
      { label: "subscription.plan.yearly_mode.manual", value: "manual" },
      { label: "subscription.plan.yearly_mode.none", value: "none" },
    ],
  },
  {
    type: "dropdown",
    name: "billing_interval",
    label: { labelText: "subscription.plan.default_period", tooltip: "subscription.plan.default_period_hint" },
    placeholder: "subscription.plan.default_period",
    defaultValue: "month",
    options: [
      { label: "subscription.interval.month", value: "month" },
      { label: "subscription.interval.year", value: "year" },
    ],
  },
  {
    type: "number",
    name: "sort_order",
    label: { labelText: "subscription.plan.sort_order" },
    placeholder: "0",
  },
  {
    type: "switch",
    name: "is_default",
    label: { labelText: "subscription.plan.is_default" },
    // No label above it: it rests on the line of the boxes beside it, centred on their height.
    className: "flex items-end pb-1.5 sm:col-span-2",
  },
  {
    type: "textarea",
    name: "description",
    label: { labelText: "subscription.plan.description" },
    placeholder: "subscription.plan.description",
    rows: 2,
    className: "col-span-full",
  },
  {
    // Drawn by the editor as a table (`subscription-plan-slabs.tsx`), which also shows where
    // each slab starts. The fields carry no label: the table's header row names them.
    type: "fieldArray",
    name: "slabs",
    minItems: 1,
    maxItems: 20,
    defaultItem: { max_clients: "", monthly_price: "", yearly_price: "" },
    addButtonLabel: "subscription.plan.slab.add",
    reserveErrorSpace: true,
    itemFields: [
      { type: "number", name: "max_clients", placeholder: "subscription.plan.slab.max_clients" },
      { type: "number", name: "monthly_price", placeholder: "subscription.plan.slab.monthly_price" },
      { type: "number", name: "yearly_price", placeholder: "subscription.plan.slab.yearly_auto" },
    ],
  },
  {
    type: "dropdown",
    name: "after_last_slab",
    label: { labelText: "subscription.plan.editor.after_last.label" },
    placeholder: "subscription.plan.editor.after_last.label",
    defaultValue: "unlimited",
    options: [
      { label: "subscription.plan.editor.after_last.unlimited", value: "unlimited" },
      { label: "subscription.plan.editor.after_last.contact", value: "contact" },
    ],
  },
  // The other limits sit in a table whose first column names them, so they carry no label.
  { type: "number", name: "limit_staff", placeholder: "subscription.plan.limits.unlimited" },
  { type: "number", name: "limit_routers", placeholder: "subscription.plan.limits.unlimited" },
  { type: "number", name: "limit_olts", placeholder: "subscription.plan.limits.unlimited" },
  {
    type: "textarea",
    name: "highlights",
    label: { labelText: "subscription.plan.editor.highlights" },
    placeholder: "subscription.plan.highlights.placeholder",
    rows: 4,
  },
];

export default SubscriptionPlanFormFieldSchema;
