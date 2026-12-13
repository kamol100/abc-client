import type { FieldValues } from "react-hook-form";
import FormBuilder from "@/components/form-builder/form-builder";
import FormTrigger from "@/components/form-trigger";
import { MyDialog } from "@/components/my-dialog";
import SubscriptionPlanEditor from "@/components/subscription/subscription-plan-editor";
import SubscriptionPlanFormFieldSchema from "@/components/subscription/subscription-plan-form-schema";
import {
  PLAN_LIMIT_METRICS,
  planHighlightLines,
  SubscriptionPlanFormSchema,
  type SubscriptionPlanFormValues,
  type SubscriptionPlanRow,
} from "@/components/subscription/subscription-plan-type";

type Props = {
  mode?: "create" | "edit";
  api?: string;
  method?: "POST" | "PUT";
  data?: Partial<SubscriptionPlanRow> & { id: string };
  /** Controlled (e.g. from a row action): no trigger button of its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** A new plan starts as one open slab; the platform adds slabs and prices. */
const NEW_PLAN = {
  slabs: [{ max_clients: "", monthly_price: "", yearly_price: "" }],
  highlights: "",
  audience: "company",
  visibility: "public",
  yearly_mode: "ten_months",
  after_last_slab: "unlimited",
  billing_interval: "month",
  status: "active",
};

/** One list for the form builder and the editor's layout, so neither is rebuilt on every render. */
const PLAN_FIELDS = SubscriptionPlanFormFieldSchema();

const blank = (value: number | null | undefined): number | string => (value === null || value === undefined ? "" : value);

/** A plan from the API, as the editor's values. */
export function planToFormValues(plan: Partial<SubscriptionPlanRow> & { id: string }): Record<string, unknown> {
  const audience = plan.audience_subscribers ?? [];
  const limits = plan.limits ?? {};
  const slabs = plan.slabs ?? [];
  const lastLimit = slabs.length > 0 ? slabs[slabs.length - 1].max_clients : null;

  return {
    id: plan.id,
    name: plan.name,
    audience: plan.audience ?? "company",
    visibility: plan.visibility ?? "public",
    description: plan.description ?? "",
    highlights: (plan.highlights ?? []).join("\n"),
    audience_companies: audience.filter((row) => row.type === "company").map((row) => row.id),
    audience_resellers: audience.filter((row) => row.type === "reseller").map((row) => row.id),
    billing_interval: plan.billing_interval ?? "month",
    yearly_mode: plan.yearly_mode ?? "ten_months",
    // A last slab with a limit stops there and shows "Contact us"; without one the plan has no upper limit.
    after_last_slab: lastLimit === null || lastLimit === undefined ? "unlimited" : "contact",
    slabs: slabs.map((slab) => ({
      max_clients: blank(slab.max_clients),
      monthly_price: blank(slab.monthly_price),
      yearly_price: blank(slab.yearly_price_set),
    })),
    tax_percent: plan.tax_percent ?? 0,
    trial_days: plan.trial_days ?? 0,
    grace_days: plan.grace_days ?? 0,
    sort_order: plan.sort_order ?? 0,
    limit_staff: blank(limits.staff),
    limit_routers: blank(limits.routers),
    limit_olts: blank(limits.olts),
    status: plan.is_active === false ? "retired" : "active",
    is_default: plan.is_default ?? false,
  };
}

/** The editor's values as the plan API takes them. */
export function planPayload(values: FieldValues): FieldValues {
  const form = values as SubscriptionPlanFormValues;
  const isPrivate = form.visibility === "private";
  const companies = isPrivate && form.audience === "company" ? form.audience_companies ?? [] : [];
  const resellers = isPrivate && form.audience === "reseller" ? form.audience_resellers ?? [] : [];

  return {
    name: form.name,
    audience: form.audience,
    visibility: form.visibility,
    description: form.description ?? "",
    highlights: planHighlightLines(form.highlights),
    billing_interval: form.billing_interval,
    yearly_mode: form.yearly_mode,
    slabs: form.slabs.map((slab) => ({
      max_clients: slab.max_clients,
      monthly_price: slab.monthly_price,
      yearly_price: form.yearly_mode === "none" ? null : slab.yearly_price,
    })),
    tax_percent: form.tax_percent,
    trial_days: form.trial_days,
    grace_days: form.grace_days,
    sort_order: form.sort_order,
    limits: Object.fromEntries(PLAN_LIMIT_METRICS.map((metric) => [metric, form[`limit_${metric}`]])),
    audience_subscribers: [
      ...companies.map((id) => ({ type: "company", id })),
      ...resellers.map((id) => ({ type: "reseller", id })),
    ],
    is_active: form.status !== "retired",
    is_default: form.is_default,
  };
}

export default function SubscriptionPlanForm({
  mode = "create",
  api = "/subscription-plans",
  method = "POST",
  data,
  open,
  onOpenChange,
}: Props) {
  return (
    <MyDialog
      size="5xl"
      title={mode === "create" || !data?.name ? `subscription.plan.${mode}` : "subscription.plan.editor.edit_named"}
      titleValues={data?.name ? { name: data.name } : undefined}
      trigger={open === undefined ? <FormTrigger mode={mode} /> : undefined}
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        formSchema={PLAN_FIELDS}
        data={data ? planToFormValues(data) : NEW_PLAN}
        api={api}
        mode={mode}
        schema={SubscriptionPlanFormSchema}
        method={method}
        queryKey="subscription-plans"
        transformPayload={planPayload}
      >
        {(render) => <SubscriptionPlanEditor fields={PLAN_FIELDS} render={render} plan={mode === "edit" ? data : undefined} />}
      </FormBuilder>
    </MyDialog>
  );
}
