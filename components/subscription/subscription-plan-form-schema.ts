import type { FormFieldConfig } from "@/components/form-builder/types";

const PRIVATE_PLAN = { field: "visibility", equals: "private" } as const;

/**
 * The plan editor (platform): who it is for, its client slabs and prices, trial and tax, the
 * other limits, and whether it is sold. Every price is whole taka a month unless it says yearly.
 */
export const SubscriptionPlanFormFieldSchema = (): FormFieldConfig[] => [
  {
    type: "text",
    name: "name",
    label: { labelText: "subscription.plan.name", mandatory: true },
    placeholder: "subscription.plan.name",
  },
  {
    type: "dropdown",
    name: "audience",
    label: { labelText: "subscription.plan.audience", mandatory: true },
    placeholder: "subscription.plan.audience",
    defaultValue: "company",
    options: [
      { label: "subscription.plan.audience_value.company", value: "company" },
      { label: "subscription.plan.audience_value.reseller", value: "reseller" },
    ],
  },
  {
    type: "dropdown",
    name: "visibility",
    label: { labelText: "subscription.plan.visibility.label", tooltip: "subscription.plan.visibility.hint" },
    placeholder: "subscription.plan.visibility.label",
    defaultValue: "public",
    options: [
      { label: "subscription.plan.visibility.public", value: "public" },
      { label: "subscription.plan.visibility.private", value: "private" },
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
    visibleWhen: { all: [PRIVATE_PLAN, { field: "audience", equals: "reseller" }] },
  },
  {
    type: "textarea",
    name: "description",
    label: { labelText: "subscription.plan.description" },
    placeholder: "subscription.plan.description",
    className: "col-span-full",
  },
  {
    type: "fieldArray",
    name: "highlights",
    label: { labelText: "subscription.plan.highlights.label", tooltip: "subscription.plan.highlights.hint" },
    className: "col-span-full",
    maxItems: 5,
    defaultItem: { text: "" },
    addButtonLabel: "subscription.plan.highlights.add",
    omitBlankItems: true,
    itemFields: [
      {
        type: "text",
        name: "text",
        placeholder: "subscription.plan.highlights.placeholder",
      },
    ],
  },
  {
    type: "fieldArray",
    name: "slabs",
    className: "col-span-full",
    minItems: 1,
    maxItems: 20,
    defaultItem: { max_clients: "", monthly_price: "", yearly_price: "" },
    addButtonLabel: "subscription.plan.slab.add",
    reserveErrorSpace: true,
    table: {
      title: "subscription.plan.slab.title",
      rowLabel: "subscription.plan.slab.row",
      removeLabel: "subscription.plan.slab.remove",
      columns: { max_clients: 4, monthly_price: 4, yearly_price: 3 },
    },
    itemFields: [
      {
        type: "number",
        name: "max_clients",
        label: { labelText: "subscription.plan.slab.max_clients", tooltip: "subscription.plan.slab.max_clients_hint" },
        placeholder: "subscription.plan.slab.no_limit",
      },
      {
        type: "number",
        name: "monthly_price",
        label: { labelText: "subscription.plan.slab.monthly_price", tooltip: "subscription.plan.slab.monthly_price_hint" },
        placeholder: "subscription.plan.slab.monthly_price",
      },
      {
        type: "number",
        name: "yearly_price",
        label: { labelText: "subscription.plan.slab.yearly_price", tooltip: "subscription.plan.slab.yearly_price_hint" },
        placeholder: "subscription.plan.slab.yearly_auto",
        visibleWhen: { field: "/yearly_mode", when: (mode) => mode !== "none" },
      },
    ],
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
    name: "trial_days",
    label: { labelText: "subscription.plan.trial_days", tooltip: "subscription.plan.trial_days_hint" },
    placeholder: "0",
  },
  {
    type: "number",
    name: "tax_percent",
    label: { labelText: "subscription.plan.tax_percent" },
    placeholder: "0",
    step: "0.01",
  },
  {
    type: "number",
    name: "grace_days",
    label: { labelText: "subscription.plan.grace_days" },
    placeholder: "0",
  },
  {
    type: "number",
    name: "sort_order",
    label: { labelText: "subscription.plan.sort_order" },
    placeholder: "0",
  },
  {
    type: "number",
    name: "limit_staff",
    label: { labelText: "subscription.plan.limits.staff", tooltip: "subscription.plan.limits.hint" },
    placeholder: "subscription.plan.limits.unlimited",
  },
  {
    type: "number",
    name: "limit_routers",
    label: { labelText: "subscription.plan.limits.routers", tooltip: "subscription.plan.limits.hint" },
    placeholder: "subscription.plan.limits.unlimited",
  },
  {
    type: "number",
    name: "limit_olts",
    label: { labelText: "subscription.plan.limits.olts", tooltip: "subscription.plan.limits.hint" },
    placeholder: "subscription.plan.limits.unlimited",
  },
  {
    type: "switch",
    name: "is_default",
    label: { labelText: "subscription.plan.is_default" },
  },
  {
    type: "switch",
    name: "is_active",
    label: { labelText: "subscription.plan.active" },
  },
];

export default SubscriptionPlanFormFieldSchema;
