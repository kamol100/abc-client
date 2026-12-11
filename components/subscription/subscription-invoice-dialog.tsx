"use client";

import { format, isValid, parse } from "date-fns";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import { Input } from "@/components/ui/input";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";

type Period = "full" | "rest";

interface InvoiceDraft {
  month: string;
  period: Period;
  days_charged: number;
  days_in_month: number;
  lines: Array<{ description: string; amount: number }>;
  total: number;
  already_invoiced: boolean;
}

type Props = {
  row: CompanySubscriptionRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const wholeTaka = (raw: string) => Math.max(0, Math.floor(Number(raw)) || 0);

/** "2026-12" → "December 2026". */
const monthName = (month: string) => {
  const parsed = parse(`${month}-01`, "yyyy-MM-dd", new Date());
  return isValid(parsed) ? format(parsed, "MMMM yyyy") : month;
};

/**
 * Confirms a subscription invoice before the platform makes it for a company or a reseller:
 * the whole month or the rest of it, the amount of each line, and a discount.
 */
export default function SubscriptionInvoiceDialog({ row, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<Period>("full");
  const [amounts, setAmounts] = useState<number[]>([]);
  const [discount, setDiscount] = useState(0);

  const { data, isLoading } = useApiQuery<ApiResponse<InvoiceDraft>>({
    queryKey: ["company-subscriptions", "invoice-preview", row.id],
    url: `company-subscriptions/${row.id}/invoice/preview`,
    params: { period },
    pagination: false,
    enabled: open,
  });
  const draft = data?.data;

  // A new draft (dialog opened, or the period changed) starts from the amounts it proposes.
  useEffect(() => {
    if (!draft) return;
    setAmounts(draft.lines.map((line) => line.amount));
    setDiscount(0);
  }, [draft]);

  const generate = useApiMutation<unknown, { period: Period; amounts: number[]; discount: number }>({
    url: `/company-subscriptions/${row.id}/invoice`,
    method: "POST",
    invalidateKeys: "company-subscriptions",
    successMessage: "subscription.company.invoice_generated",
    defaultErrorMessage: "subscription.company.invoice_failed",
    onSuccess: () => onOpenChange(false),
  });

  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  const payable = total - discount;
  const ready = draft !== undefined && !isLoading && amounts.length === draft.lines.length;
  const blocked = !ready || draft.already_invoiced || discount > total || generate.isPending;

  return (
    <MyDialog
      size="xl"
      title="subscription.invoice.confirm_title"
      titleValues={{ name: row.reseller?.name ?? row.company?.name ?? "" }}
      open={open}
      onOpenChange={onOpenChange}
      loading={generate.isPending}
      footer={({ close, loading }) => (
        <>
          <MyButton action="cancel" variant="outline" size="default" onClick={close} disabled={loading} title={t("common.cancel")} />
          <MyButton
            action="save"
            variant="default"
            size="default"
            title="subscription.company.generate_invoice"
            disabled={blocked}
            loading={loading}
            onClick={() => generate.mutate({ period, amounts, discount })}
          />
        </>
      )}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("subscription.invoice.period")}</p>
          <div className="flex flex-wrap gap-2">
            {(["full", "rest"] as const).map((value) => (
              <MyButton
                key={value}
                type="button"
                icon={false}
                size="sm"
                variant={period === value ? "default" : "outline"}
                title={`subscription.invoice.period_${value}`}
                disabled={generate.isPending}
                onClick={() => setPeriod(value)}
              />
            ))}
          </div>
          {/* One line in both states, so the lines below do not move when the period changes. */}
          <p className="min-h-5 text-xs text-muted-foreground">
            {draft
              ? draft.period === "rest"
                ? t("subscription.invoice.rest_hint", { days: draft.days_charged, total: draft.days_in_month, month: monthName(draft.month) })
                : t("subscription.invoice.full_hint", { month: monthName(draft.month) })
              : ""}
          </p>
        </div>

        {/* Height of a typical draft while it loads, so the dialog does not jump. */}
        <div className="min-h-32 space-y-2">
          {!ready ? (
            <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
          ) : draft.already_invoiced ? (
            <p className="text-sm text-destructive" role="alert">
              {t("subscription.invoice.errors.exists")}
            </p>
          ) : (
            <>
              {draft.lines.map((line, index) => (
                <div key={line.description} className="flex items-center justify-between gap-3">
                  <label htmlFor={`invoice-line-${row.id}-${index}`} className="min-w-0 text-sm">
                    {line.description}
                  </label>
                  <Input
                    id={`invoice-line-${row.id}-${index}`}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    className="h-9 w-32 shrink-0 text-right"
                    value={String(amounts[index] ?? 0)}
                    disabled={generate.isPending}
                    onChange={(event) =>
                      setAmounts((current) => current.map((amount, i) => (i === index ? wholeTaka(event.target.value) : amount)))
                    }
                  />
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                <label htmlFor={`invoice-discount-${row.id}`} className="text-sm">
                  {t("subscription.invoice.discount")}
                </label>
                <Input
                  id={`invoice-discount-${row.id}`}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  className="h-9 w-32 shrink-0 text-right"
                  value={String(discount)}
                  disabled={generate.isPending}
                  onChange={(event) => setDiscount(wholeTaka(event.target.value))}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2">
                <span className="text-sm font-medium">{t("subscription.invoice.payable")}</span>
                <span className="text-base font-semibold tabular-nums">৳{Math.max(0, payable)}</span>
              </div>
              {/* Reserved line: a message here must not push the buttons. */}
              <p className="min-h-5 text-xs text-destructive" role="alert">
                {discount > total
                  ? t("subscription.invoice.errors.discount")
                  : payable === 0
                    ? t("subscription.invoice.nothing_to_pay")
                    : ""}
              </p>
            </>
          )}
        </div>
      </div>
    </MyDialog>
  );
}
