import { FieldConfig } from "@/components/form-wrapper/form-builder-type";

const isAddon = { field: "kind", equals: "addon" } as const;

/** Shown for an add-on sold to this kind of subscriber (alone or with the other kind). */
const soldTo = (audience: "company" | "reseller") => ({
  all: [isAddon, { field: "addon_offered_to", when: (value: unknown) => value === audience || value === "both" }],
});

export const FeatureFormFieldSchema = (mode: "create" | "edit" = "create"): FieldConfig[] => {
  return [
    {
      type: "text",
      name: "key",
      label: { labelText: "subscription.feature.key", mandatory: true },
      placeholder: "subscription.feature.key",
      permission: mode === "create",
    },
    {
      type: "text",
      name: "name",
      label: { labelText: "subscription.feature.name", mandatory: true },
      placeholder: "subscription.feature.name",
    },
    {
      type: "textarea",
      name: "description",
      label: { labelText: "subscription.feature.description" },
      placeholder: "subscription.feature.description",
    },
    {
      type: "number",
      name: "sort_order",
      label: { labelText: "subscription.feature.sort_order" },
      placeholder: "subscription.feature.sort_order",
    },
    {
      type: "radio",
      name: "kind",
      label: { labelText: "subscription.feature.kind.label" },
      direction: "row",
      defaultValue: "core",
      options: [
        { label: "subscription.feature.kind.core", value: "core" },
        { label: "subscription.feature.kind.addon", value: "addon" },
      ],
    },
    {
      type: "radio",
      name: "addon_offered_to",
      label: { labelText: "subscription.feature.addon.offered_to", mandatory: true },
      direction: "row",
      defaultValue: "both",
      visibleWhen: { ...isAddon, resetValue: "both" },
      options: [
        { label: "subscription.feature.addon.to_company", value: "company" },
        { label: "subscription.feature.addon.to_reseller", value: "reseller" },
        { label: "subscription.feature.addon.to_both", value: "both" },
      ],
    },
    {
      type: "number",
      name: "addon_company_price",
      label: { labelText: "subscription.feature.addon.company_price" },
      placeholder: "subscription.feature.addon.company_price",
      visibleWhen: soldTo("company"),
    },
    {
      type: "number",
      name: "addon_reseller_price",
      label: { labelText: "subscription.feature.addon.reseller_price" },
      placeholder: "subscription.feature.addon.reseller_price",
      visibleWhen: soldTo("reseller"),
    },
    {
      type: "number",
      name: "addon_discount_percent",
      label: { labelText: "subscription.feature.addon.discount_percent" },
      placeholder: "subscription.feature.addon.discount_percent",
      visibleWhen: isAddon,
    },
    {
      type: "number",
      name: "addon_discount_months",
      label: { labelText: "subscription.feature.addon.discount_months" },
      placeholder: "subscription.feature.addon.discount_months",
      visibleWhen: isAddon,
    },
    {
      type: "number",
      name: "addon_trial_days",
      label: { labelText: "subscription.feature.addon.trial_days" },
      placeholder: "subscription.feature.addon.trial_days",
      visibleWhen: isAddon,
    },
    {
      type: "dropdown",
      name: "addon_expired_mode",
      label: { labelText: "subscription.feature.addon.expired_mode" },
      placeholder: "subscription.feature.addon.expired_mode",
      visibleWhen: isAddon,
      defaultValue: "read_only",
      options: [
        { label: "subscription.mode.full", value: "full" },
        { label: "subscription.mode.read_only", value: "read_only" },
        { label: "subscription.mode.disabled", value: "disabled" },
      ],
    },
  ];
};

export default FeatureFormFieldSchema;
