"use client";

import { useEffect } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useFormContext, useWatch } from "react-hook-form";
import RadioField from "@/components/form/radio-field";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { formatMoney, toNumber } from "@/lib/helper/helper";

export const INVOICE_PERIOD_FULL_MONTH = "full_month";
export const INVOICE_PERIOD_REST_OF_MONTH = "rest_of_month";

/** What the API would bill a new client on the chosen package (GET /client-new-invoice-preview). */
type NewInvoicePreview = {
  enabled: boolean;
  package_price: number | null;
  remaining_days: number;
  full_month_amount: number | null;
  rest_of_month_amount: number | null;
};

/**
 * The amount beside a choice. While it loads, a box of about the same width holds
 * its place, so the line keeps its height and the labels do not move.
 */
function Amount({ value, loading }: { value: number | null | undefined; loading: boolean }) {
  if (loading) {
    return <Skeleton className="ml-2 inline-block h-4 w-14 align-middle" />;
  }
  if (value == null) return null;
  return <span className="ml-2 tabular-nums text-muted-foreground">{formatMoney(value)}</span>;
}

/**
 * The first internet bill of a new auto-billing client: the full month (the default)
 * or only the days left this month. Shown by the client form only when the company
 * setting "Create invoice for billing type auto" is on and a package is chosen; the
 * amounts come from the API, on the same clock it bills with.
 */
export default function ClientInvoicePeriodField({ name }: { name: string }) {
  const packageId = useWatch({ name: "package_id" }) as unknown;
  const hasPackage = packageId !== null && packageId !== undefined && packageId !== "";

  const { data, isFetching, isPlaceholderData } = useApiQuery<ApiResponse<NewInvoicePreview>>({
    queryKey: ["clients", "new-invoice-preview"],
    url: "client-new-invoice-preview",
    params: { package_id: hasPackage ? String(packageId) : undefined },
    pagination: false,
    enabled: hasPackage,
    // Another package keeps the last amounts (under a skeleton) and the days in the label.
    placeholderData: keepPreviousData,
  });

  const preview = data?.data;
  const loading = !preview || (isFetching && isPlaceholderData);
  const remainingDays = preview ? toNumber(preview.remaining_days) : 0;
  // On the 30th and 31st no billing day is left, so only the full month can be billed.
  const restDisabled = Boolean(preview) && remainingDays < 1;

  const { getValues, setValue } = useFormContext();
  useEffect(() => {
    if (restDisabled && getValues(name) === INVOICE_PERIOD_REST_OF_MONTH) {
      setValue(name, INVOICE_PERIOD_FULL_MONTH);
    }
  }, [restDisabled, name, getValues, setValue]);

  return (
    <RadioField
      name={name}
      label={{ labelText: "client.invoice_period.label" }}
      direction="row"
      defaultValue={INVOICE_PERIOD_FULL_MONTH}
      options={[
        {
          value: INVOICE_PERIOD_FULL_MONTH,
          label: "client.invoice_period.full_month",
          trailing: <Amount value={preview?.full_month_amount} loading={loading} />,
        },
        {
          value: INVOICE_PERIOD_REST_OF_MONTH,
          label: "client.invoice_period.rest_of_month",
          labelValues: { days: remainingDays },
          disabled: restDisabled,
          trailing: <Amount value={preview?.rest_of_month_amount} loading={loading} />,
        },
      ]}
    />
  );
}
