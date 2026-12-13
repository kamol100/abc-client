"use client";

import type { FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormBuilder from "@/components/form-builder/form-builder";
import type { FormFieldConfig } from "@/components/form-builder/types";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { SubscriptionDate } from "@/components/subscription/company-subscription-column";
import type { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import {
  discountPayload,
  discountToFormValues,
  SubscriptionDiscountFormSchema,
  type SubscriptionDiscountFormValues,
  type SubscriptionDiscountPayload,
  type SubscriptionPrice,
} from "@/components/subscription/subscription-discount-type";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";

type Props = {
  row: CompanySubscriptionRow;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const fields: FormFieldConfig[] = [
  {
    type: "dropdown",
    name: "type",
    label: { labelText: "subscription.discount.type" },
    placeholder: "subscription.discount.type",
    options: [
      { label: "subscription.discount.type_percent", value: "percent" },
      { label: "subscription.discount.type_fixed", value: "fixed" },
    ],
  },
  {
    type: "number",
    name: "value",
    label: { labelText: "subscription.discount.value", tooltip: "subscription.discount.value_hint" },
    placeholder: "subscription.discount.value",
  },
  {
    type: "dropdown",
    name: "duration",
    label: { labelText: "subscription.discount.duration" },
    placeholder: "subscription.discount.duration",
    options: [
      { label: "subscription.discount.duration_forever", value: "forever" },
      { label: "subscription.discount.duration_months", value: "months" },
      { label: "subscription.discount.duration_until", value: "until" },
    ],
  },
  {
    type: "number",
    name: "months",
    label: { labelText: "subscription.discount.months" },
    placeholder: "subscription.discount.months",
    visibleWhen: { field: "duration", equals: "months" },
  },
  {
    type: "date",
    name: "until",
    label: { labelText: "subscription.discount.until" },
    placeholder: "subscription.discount.until",
    visibleWhen: { field: "duration", equals: "until" },
  },
  {
    type: "textarea",
    name: "reason",
    label: { labelText: "subscription.discount.reason" },
    placeholder: "subscription.discount.reason",
    className: "col-span-full",
  },
];

/** One line of the price box. Empty while loading, so the box keeps its height. */
function PriceLine({ label, value, strong }: { label: string; value?: number; strong?: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className={strong ? "font-medium" : "text-muted-foreground"}>{t(label)}</span>
      <span className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>
        {value === undefined ? "—" : `৳${value.toLocaleString()}`}
      </span>
    </div>
  );
}

function PriceBox({ price }: { price?: SubscriptionPrice }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-1.5 rounded-md border bg-muted/40 p-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{t("subscription.discount.price_now")}</span>
        <span>{price ? t(`subscription.period.${price.period}`) : "—"}</span>
      </div>
      <PriceLine label="subscription.discount.full" value={price?.full} />
      <PriceLine label="subscription.discount.less" value={price ? (price.discount > 0 ? -price.discount : 0) : undefined} />
      <PriceLine label="subscription.discount.tax" value={price?.tax} />
      <PriceLine label="subscription.discount.total" value={price?.total} strong />
    </div>
  );
}

/**
 * The platform gives, changes or removes one subscriber's discount (⚙ → Discount on the company and
 * reseller subscription lists). It applies to bills issued after it is saved.
 */
export default function SubscriptionDiscountDialog({ row, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const url = `/company-subscriptions/${row.id}/discount`;
  const { data, isLoading } = useApiQuery<ApiResponse<SubscriptionDiscountPayload>>({
    queryKey: ["company-subscriptions", row.id, "discount"],
    url,
    pagination: false,
    enabled: open === true,
  });
  const remove = useApiMutation<ApiResponse<SubscriptionDiscountPayload>>({
    url,
    method: "DELETE",
    invalidateKeys: "company-subscriptions",
    successMessage: "subscription.discount.removed",
  });

  const discount = data?.data?.discount ?? null;

  return (
    <MyDialog
      size="xl"
      title="subscription.discount.title"
      titleValues={{ name: row.reseller?.name ?? row.company?.name ?? "" }}
      open={open}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <PriceBox price={data?.data?.price} />

        {discount ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <MyBadge type={discount.active ? "success" : "pending"} variant="soft" size="sm">
                {t(discount.active ? "subscription.discount.active" : "subscription.discount.inactive")}
              </MyBadge>
              <span>
                {t(discount.type === "percent" ? "subscription.discount.summary_percent" : "subscription.discount.summary_fixed", {
                  value: discount.value.toLocaleString(),
                })}
              </span>
              <span className="text-muted-foreground">
                <SubscriptionDate value={discount.starts_at} />
                {" → "}
                {discount.ends_at ? <SubscriptionDate value={discount.ends_at} /> : t("subscription.discount.no_end")}
              </span>
            </div>
            <MyButton
              type="button"
              variant="outline"
              action="delete"
              title="subscription.discount.remove"
              loading={remove.isPending}
              disabled={remove.isPending}
              onClick={() => remove.mutate(undefined)}
            />
          </div>
        ) : null}

        <FormBuilder
          // A new form once the saved discount loads or changes, so its values follow. It is
          // drawn while loading too, so the dialog keeps its height.
          key={discount?.id ?? (isLoading ? "loading" : "new")}
          formSchema={fields}
          grids={2}
          data={discountToFormValues(discount)}
          api={url}
          mode="create"
          method="PUT"
          schema={SubscriptionDiscountFormSchema}
          queryKey="company-subscriptions"
          successMessage="subscription.discount.saved"
          resetOnSuccess={false}
          transformPayload={(values: FieldValues) => discountPayload(values as SubscriptionDiscountFormValues)}
          submitTitle={discount ? "subscription.discount.update" : "subscription.discount.give"}
        />
      </div>
    </MyDialog>
  );
}
