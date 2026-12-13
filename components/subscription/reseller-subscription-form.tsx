import { FieldConfig } from "@/components/form-wrapper/form-builder-type";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { MyDialog } from "@/components/my-dialog";
import {
  CompanySubscriptionRow,
  ResellerSubscriptionFormSchema,
  SUBSCRIPTION_STATUSES,
} from "@/components/subscription/company-subscription-type";
import { noticeLockField, noticeLockPayload, withNoticeLockChoice } from "@/components/subscription/subscription-notice-lock";

const fields = (mode: "create" | "edit"): FieldConfig[] => [
  {
    type: "dropdown",
    name: "plan_id",
    valueKey: "plan",
    label: { labelText: "subscription.reseller.plan", mandatory: true },
    placeholder: "subscription.reseller.plan",
    // Only plans made for resellers.
    api: "/dropdown-subscription-plans?audience=reseller",
    valueMapping: { idKey: "id", labelKey: "name" },
  },
  {
    type: "dropdown",
    name: "status",
    label: { labelText: "subscription.status", mandatory: true },
    placeholder: "subscription.status",
    defaultValue: "active",
    options: SUBSCRIPTION_STATUSES.map((status) => ({
      label: `subscription.status_value.${status}`,
      value: status,
    })),
  },
  {
    type: "number",
    name: "grace_days",
    label: { labelText: "subscription.company.grace_days" },
    placeholder: "subscription.company.grace_days",
  },
  {
    type: "date",
    name: "starts_at",
    label: { labelText: "subscription.starts_at" },
    placeholder: "subscription.starts_at",
  },
  {
    type: "date",
    name: "ends_at",
    label: { labelText: "subscription.ends_at" },
    placeholder: "subscription.ends_at",
  },
  // Set on an existing subscription only (the API reads it on update).
  ...(mode === "edit" ? [noticeLockField] : []),
];

type Props = {
  reseller: { id: string; name: string };
  /** The reseller's subscription to change; leave out to give it its first plan. */
  subscription?: CompanySubscriptionRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** The plan of one reseller: assign the first one, or change the plan, status and dates. */
export default function ResellerSubscriptionForm({ reseller, subscription, open, onOpenChange }: Props) {
  const mode = subscription ? "edit" : "create";

  return (
    <MyDialog
      size="xl"
      title={mode === "create" ? "subscription.reseller.assign" : "subscription.reseller.edit"}
      titleValues={{ name: reseller.name }}
      open={open}
      onOpenChange={onOpenChange}
    >
      <FormBuilder
        formSchema={fields(mode)}
        grids={2}
        data={subscription ? withNoticeLockChoice(subscription) : undefined}
        api="/company-subscriptions"
        mode={mode}
        method={mode === "create" ? "POST" : "PUT"}
        schema={ResellerSubscriptionFormSchema}
        // The reseller is the row's; the API finds its company from it.
        extraPayload={mode === "create" ? { reseller_id: reseller.id } : undefined}
        queryKey="company-subscriptions"
        hydrateOnEdit="never"
        transformPayload={noticeLockPayload}
      />
    </MyDialog>
  );
}
