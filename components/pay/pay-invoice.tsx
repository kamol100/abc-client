"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Loader2, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MyButton } from "@/components/my-button";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import { BkashIcon } from "@/components/bkash-payment/bkash-icon";
import { DemoPayNote } from "@/components/demo/demo-pay-note";
import {
  bkashReturnTargetFromPath,
  useBkashPayment,
  type BkashReturnTarget,
} from "@/components/bkash-payment/use-bkash-payment";
import type { ClientPaymentData } from "@/types/pay-types";
import DisplayCount from "@/components/display-count";

type PayInvoiceProps = {
  data: ClientPaymentData;
  onSearchAgain?: () => void;
  returnTarget?: BkashReturnTarget;
};

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-2 text-sm">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="text-right font-medium tabular-nums">{value}</span>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</span>
  );
}

export default function PayInvoice({ data, onSearchAgain, returnTarget }: PayInvoiceProps) {
  const { t } = useTranslation();
  const hasInvoices = data.invoice.length > 0;
  const { startPayment, isCreating } = useBkashPayment();

  const totalDiscountByInvoiceId = useMemo(() => {
    const totals = new Map<string, number>();
    for (const inv of data.invoice) {
      totals.set(inv.id, toNumber(inv.discount) + toNumber(inv.line_total_discount));
    }
    return totals;
  }, [data.invoice]);

  const invoiceItemTotalByInvoiceId = useMemo(() => {
    const totals = new Map<string, number>();
    for (const inv of data.invoice) {
      totals.set(inv.id, toNumber(inv.after_discount_amount) + toNumber(inv.discount) + toNumber(inv.line_total_discount));
    }
    return totals;
  }, [data.invoice]);

  const invoiceTotal = useMemo(() => {
    return data.invoice.reduce((acc, inv) => acc + toNumber(inv.after_discount_amount) + toNumber(inv.discount) + toNumber(inv.line_total_discount), 0);
  }, [data.invoice]);
  const invoiceDiscountTotal = useMemo(() => {
    return data.invoice.reduce((acc, inv) => acc + toNumber(inv.discount) + toNumber(inv.line_total_discount), 0);
  }, [data.invoice]);
  // Part payments already made: the bill total less discount less this equals the due.
  const invoicePaidTotal = useMemo(() => {
    return data.invoice.reduce((acc, inv) => acc + toNumber(inv.amount_paid), 0);
  }, [data.invoice]);

  const handlePayBkash = () => {
    if (!hasInvoices || Number(data.total_due) <= 0) return;
    const invoiceTrack = data.invoice.map((inv) => inv.invoice_id).join(",");
    startPayment({
      clientId: data.id,
      amount: data.total_due,
      invoiceTrack,
      returnTarget: returnTarget ?? bkashReturnTargetFromPath(window.location.pathname),
    });
  };
  const totalDue = toNumber(data.total_due);
  const canPay = hasInvoices && totalDue > 0;

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <Card className="rounded-2xl">
        <CardContent className="space-y-3 p-5">
          <p className="text-sm text-muted-foreground">{t("pay.result.greeting", { name: data.name })}</p>
          <div className="space-y-0.5">
            <SectionLabel>{t("pay.result.total_due")}</SectionLabel>
            <div className="text-4xl font-bold tracking-tight tabular-nums">
              <DisplayCount amount={totalDue} formatCurrency />
            </div>
          </div>
          {hasInvoices || invoiceDiscountTotal > 0 || invoicePaidTotal > 0 ? (
            <div className="flex flex-wrap gap-2">
              {hasInvoices ? (
                <Badge variant="secondary" className="h-7 rounded-full px-2.5 text-xs font-semibold">
                  {t("pay.result.unpaid_count", { count: data.invoice.length })}
                </Badge>
              ) : null}
              {invoiceDiscountTotal > 0 ? (
                <Badge variant="outline" className="h-7 gap-1 rounded-full px-2.5 text-xs font-semibold text-primary">
                  <DisplayCount amount={invoiceDiscountTotal} formatCurrency />
                  {t("pay.result.discount_applied")}
                </Badge>
              ) : null}
              {invoicePaidTotal > 0 ? (
                <Badge variant="outline" className="h-7 gap-1 rounded-full px-2.5 text-xs font-semibold">
                  <DisplayCount amount={invoicePaidTotal} formatCurrency />
                  {t("pay.result.paid_badge")}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardContent className="space-y-2.5 p-5">
          <h2 className="mb-1 flex items-center gap-1.5">
            <User className="size-3.5 text-muted-foreground" aria-hidden />
            <SectionLabel>{t("pay.result.account")}</SectionLabel>
          </h2>
          <InfoRow label={t("common.name")} value={data.name} />
          <InfoRow label={t("common.phone")} value={data.phone} />
          <InfoRow label={t("pay.result.package")} value={data?.package?.name ?? "-"} />
          {data?.package?.price != null && (
            <InfoRow label={t("pay.result.price")} value={formatMoney(data.package.price)} />
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden rounded-2xl">
        <h2 className="px-5 pb-2 pt-4">
          <SectionLabel>{t("pay.result.unpaid_invoices")}</SectionLabel>
        </h2>
        {hasInvoices ? (
          <ul>
            {data.invoice.map((invoice) => {
              const discount = totalDiscountByInvoiceId.get(invoice.id) ?? 0;
              const paid = toNumber(invoice.amount_paid);
              return (
                <li key={invoice.id} className="flex items-center justify-between gap-3 border-t px-5 py-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold">{t(`common.${invoice.month.toLowerCase()}`)}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      <span className="font-mono">#{invoice.invoice_id}</span>
                      {invoice.invoice_type ? ` · ${invoice.invoice_type}` : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                    <span className="text-sm font-semibold tabular-nums">
                      <DisplayCount amount={toNumber(invoice.after_discount_amount)} formatCurrency />
                    </span>
                    {discount > 0 ? (
                      <span className="text-xs text-primary tabular-nums">
                        <DisplayCount amount={invoiceItemTotalByInvoiceId.get(invoice.id) ?? 0} formatCurrency />
                        {" − "}
                        <DisplayCount amount={discount} formatCurrency /> {t("pay.result.off")}
                      </span>
                    ) : null}
                    {paid > 0 ? (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {t("pay.result.invoice_paid")} <DisplayCount amount={paid} formatCurrency />
                        {" · "}
                        <span className="font-semibold text-foreground">
                          {t("pay.result.invoice_due")} <DisplayCount amount={toNumber(invoice.remaining)} formatCurrency />
                        </span>
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="border-t px-5 py-8 text-center text-sm text-muted-foreground">
            {t("pay.result.no_invoices")}
          </p>
        )}
        <div className="space-y-2 border-t bg-muted/40 px-5 py-3.5">
          <InfoRow label={t("pay.result.invoice_total")} value={<DisplayCount amount={invoiceTotal} formatCurrency />} />
          <InfoRow
            label={t("pay.result.total_discount")}
            value={<DisplayCount amount={invoiceDiscountTotal} formatCurrency />}
          />
          {invoicePaidTotal > 0 ? (
            <InfoRow
              label={t("pay.result.total_paid")}
              value={<DisplayCount amount={invoicePaidTotal} formatCurrency />}
            />
          ) : null}
          <div className="flex items-center justify-between gap-2 border-t border-dashed pt-2 text-base font-bold">
            <span>{t("pay.result.total_due")}</span>
            <span className="tabular-nums">
              <DisplayCount amount={totalDue} formatCurrency />
            </span>
          </div>
        </div>
      </Card>

      <DemoPayNote demo={data.demo} />

      {onSearchAgain ? (
        <MyButton
          type="button"
          variant="ghost"
          size="default"
          className="mx-auto flex w-fit"
          onClick={onSearchAgain}
          icon={false}
        >
          <ArrowLeft className="size-4" />
          {t("pay.result.search_another")}
        </MyButton>
      ) : null}

      {/* Stays at the bottom of the screen (or dialog) while the bill scrolls. */}
      <div className="sticky bottom-0 z-10 -mx-4 space-y-1.5 border-t bg-background/95 px-4 pb-4 pt-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <MyButton
          type="button"
          variant="default"
          size="lg"
          className="w-full"
          onClick={handlePayBkash}
          disabled={isCreating || !canPay}
          icon={false}
        >
          {isCreating ? (
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          ) : (
            <BkashIcon />
          )}
          {isCreating ? t("pay.bkash.creating") : t("pay.result.pay_bkash")}
        </MyButton>
        {canPay ? (
          <p className="text-center text-xs text-muted-foreground">{t("pay.result.bkash_redirect_note")}</p>
        ) : null}
      </div>
    </div>
  );
}
