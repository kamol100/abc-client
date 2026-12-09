"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronDown, Loader2, Router, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { MyButton } from "@/components/my-button";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import { BkashIcon } from "@/components/bkash-payment/bkash-icon";
import { DemoPayNote } from "@/components/demo/demo-pay-note";
import {
  bkashReturnTargetFromPath,
  useBkashPayment,
  type BkashReturnTarget,
} from "@/components/bkash-payment/use-bkash-payment";
import {
  billDuePaisa,
  connectionsOf,
  invoiceReference,
  payableBills,
  paySelection,
} from "@/components/pay/pay-selection";
import type { ClientPaymentData } from "@/types/pay-types";
import DisplayCount from "@/components/display-count";

type PayInvoiceProps = {
  data: ClientPaymentData;
  onSearchAgain?: () => void;
  returnTarget?: BkashReturnTarget;
};

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</span>
  );
}

/**
 * The pay page of a customer: the connection it was opened for and, when the customer has
 * more (linked connections, or several on one phone number), those too. Every unpaid bill
 * starts ticked. The customer unticks a whole connection or single bills, and pays the rest
 * with one bKash payment; the API pays exactly the ticked bills, each for its own connection.
 */
export default function PayInvoice(props: PayInvoiceProps) {
  // The ticks belong to one set of bills: other bills (another customer, or the same one after
  // a payment) start again with everything ticked.
  const billsKey = connectionsOf(props.data)
    .flatMap((connection) => payableBills(connection).map((bill) => bill.id))
    .join(",");

  return <PayInvoiceBills key={billsKey} {...props} />;
}

function PayInvoiceBills({ data, onSearchAgain, returnTarget }: PayInvoiceProps) {
  const { t } = useTranslation();
  const { startPayment, isCreating } = useBkashPayment();

  const connections = useMemo(() => connectionsOf(data), [data]);
  const several = connections.length > 1;
  // A pay link names one connection: the first one listed is the one the link was sent for.
  const openedFromLink = several && data.opened_by === "link";
  // The owner decides whether customers may untick bills. When not, every bill is paid and
  // the tick boxes stay ticked and locked.
  const canChoose = data.can_choose_bills === true;
  const allBillIds = useMemo(
    () => connections.flatMap((connection) => payableBills(connection).map((bill) => bill.id)),
    [connections],
  );
  // Ticks are kept per bill; a connection's tick box follows its bills.
  const [selected, setSelected] = useState<string[]>(allBillIds);
  // One connection shows its bills as before. Of several, the ones with more than one unpaid
  // bill start open, because each of those bills has a tick box.
  const [expanded, setExpanded] = useState<string[]>(() =>
    connections
      .filter((connection) => !several || payableBills(connection).length > 1)
      .map((connection) => connection.id),
  );

  const selection = useMemo(() => paySelection(connections, selected), [connections, selected]);
  const total = selection.total / 100;
  const payableConnections = connections.filter((connection) => payableBills(connection).length > 0);
  const allTicked = allBillIds.length > 0 && selection.bills.length === allBillIds.length;
  const canPay = selection.total > 0;

  const toggleConnection = (connection: ClientPaymentData, checked: boolean) => {
    const ids = payableBills(connection).map((bill) => bill.id);
    setSelected((current) =>
      checked ? [...new Set([...current, ...ids])] : current.filter((id) => !ids.includes(id)),
    );
  };
  const toggleBill = (id: string, checked: boolean) =>
    setSelected((current) => (checked ? [...current, id] : current.filter((item) => item !== id)));
  const toggleBills = (id: string) =>
    setExpanded((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const handlePayBkash = () => {
    if (!canPay) return;
    startPayment({
      clientId: data.id,
      amount: total,
      invoiceTrack: invoiceReference(selection.bills),
      invoiceIds: selection.bills.map((bill) => bill.id),
      openedBy: data.opened_by,
      returnTarget: returnTarget ?? bkashReturnTargetFromPath(window.location.pathname),
    });
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <Card className="rounded-2xl">
        <CardContent className="space-y-3 p-5">
          <p className="text-sm text-muted-foreground">{t("pay.result.greeting", { name: data.name })}</p>
          <div className="space-y-0.5">
            <SectionLabel>{t(allBillIds.length > 1 ? "pay.multi.total_selected" : "pay.result.total_due")}</SectionLabel>
            <div className="text-4xl font-bold tracking-tight tabular-nums">
              <DisplayCount amount={total} formatCurrency />
            </div>
          </div>
          <div className="flex min-h-7 flex-wrap gap-2">
            {several ? (
              <Badge variant="secondary" className="h-7 rounded-full px-2.5 text-xs font-semibold">
                {t("pay.multi.selected_count", {
                  selected: selection.connections.length,
                  total: payableConnections.length,
                })}
              </Badge>
            ) : null}
            {allBillIds.length > 0 ? (
              <Badge variant="outline" className="h-7 rounded-full px-2.5 text-xs font-semibold">
                {allBillIds.length > 1
                  ? t("pay.multi.bills_selected", { selected: selection.bills.length, total: allBillIds.length })
                  : t("pay.result.unpaid_count", { count: 1 })}
              </Badge>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden rounded-2xl">
        <div className="flex items-center gap-3 px-5 pb-2 pt-4">
          <h2 className="flex items-center gap-1.5">
            {several ? (
              <Router className="size-3.5 text-muted-foreground" aria-hidden />
            ) : (
              <User className="size-3.5 text-muted-foreground" aria-hidden />
            )}
            <SectionLabel>{t(several ? "pay.multi.connections" : "pay.result.account")}</SectionLabel>
          </h2>
          {allBillIds.length > 1 ? (
            <label className={cn("ml-auto flex items-center gap-2 text-sm font-medium", canChoose && "cursor-pointer")}>
              <Checkbox
                checked={allTicked ? true : selection.bills.length > 0 ? "indeterminate" : false}
                disabled={!canChoose}
                onCheckedChange={(checked) => setSelected(checked === true ? allBillIds : [])}
                data-testid="pay-select-all"
              />
              {t("pay.multi.select_all")}
            </label>
          ) : null}
        </div>
        <ul>
          {connections.map((connection, index) => {
            const bills = payableBills(connection);
            const billIds = bills.map((bill) => bill.id);
            const tickedCount = billIds.filter((id) => selected.includes(id)).length;
            const duePaisa = bills.reduce((sum, bill) => sum + billDuePaisa(bill), 0);
            const hasDue = duePaisa > 0;
            const open = expanded.includes(connection.id);
            // One unpaid bill is the connection itself; several get a tick box each.
            const billBoxes = billIds.length > 1;
            const details = [connection.sid, connection.package?.name].filter(Boolean).join(" · ");
            const boxId = `pay-connection-${connection.id}`;
            return (
              <li key={connection.id} className={cn("border-t", several && tickedCount > 0 && "bg-muted/40")}>
                <div className="flex items-start gap-3 px-5 py-3">
                  {several ? (
                    <Checkbox
                      id={boxId}
                      className="mt-1"
                      checked={!hasDue ? false : tickedCount === billIds.length ? true : tickedCount > 0 ? "indeterminate" : false}
                      disabled={!hasDue || !canChoose}
                      onCheckedChange={(checked) => toggleConnection(connection, checked === true)}
                    />
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <label
                      htmlFor={several ? boxId : undefined}
                      className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", several && hasDue && canChoose && "cursor-pointer")}
                    >
                      <span className="text-sm font-semibold">{connection.name}</span>
                      {openedFromLink && index === 0 ? (
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                          {t("pay.multi.this_link")}
                        </span>
                      ) : null}
                    </label>
                    {details ? <div className="truncate text-xs text-muted-foreground">{details}</div> : null}
                    <div className="truncate text-xs text-muted-foreground">{connection.address || connection.phone}</div>
                    {hasDue ? (
                      <button
                        type="button"
                        onClick={() => toggleBills(connection.id)}
                        aria-expanded={open}
                        className="flex items-center gap-1 rounded pt-1 text-xs font-medium text-foreground/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {t("pay.result.unpaid_count", { count: bills.length })}
                        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
                      </button>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className={cn("text-sm font-semibold tabular-nums", !hasDue && "text-muted-foreground")}>
                      {hasDue ? <DisplayCount amount={duePaisa / 100} formatCurrency /> : t("pay.multi.no_due")}
                    </span>
                  </div>
                </div>
                {open && hasDue ? (
                  <ul className={cn("border-t border-dashed bg-background/60", several && "pl-7")}>
                    {bills.map((bill) => {
                      const discount = toNumber(bill.discount) + toNumber(bill.line_total_discount);
                      const paid = toNumber(bill.amount_paid);
                      const billBoxId = `pay-bill-${bill.id}`;
                      return (
                        <li
                          key={bill.id}
                          className="flex items-center gap-3 px-5 py-2.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-dashed"
                        >
                          {billBoxes ? (
                            <Checkbox
                              id={billBoxId}
                              checked={selected.includes(bill.id)}
                              disabled={!canChoose}
                              onCheckedChange={(checked) => toggleBill(bill.id, checked === true)}
                            />
                          ) : null}
                          <label
                            htmlFor={billBoxes ? billBoxId : undefined}
                            className={cn("min-w-0 flex-1 space-y-0.5", billBoxes && canChoose && "cursor-pointer")}
                          >
                            <div className="text-sm font-medium">{t(`common.${bill.month.toLowerCase()}`)}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              <span className="font-mono">#{bill.invoice_id}</span>
                              {bill.invoice_type ? ` · ${bill.invoice_type}` : null}
                            </div>
                          </label>
                          <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
                            <span className="text-sm font-semibold tabular-nums">
                              <DisplayCount amount={billDuePaisa(bill) / 100} formatCurrency />
                            </span>
                            {discount > 0 || paid > 0 ? (
                              <span className="text-xs text-muted-foreground tabular-nums">
                                <DisplayCount amount={toNumber(bill.after_discount_amount) + discount} formatCurrency />
                                {discount > 0 ? (
                                  <>
                                    {" − "}
                                    <DisplayCount amount={discount} formatCurrency /> {t("pay.result.off")}
                                  </>
                                ) : null}
                                {paid > 0 ? (
                                  <>
                                    {" · "}
                                    {t("pay.result.invoice_paid")} <DisplayCount amount={paid} formatCurrency />
                                  </>
                                ) : null}
                              </span>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
        {allBillIds.length === 0 ? (
          <p className="border-t px-5 py-8 text-center text-sm text-muted-foreground">{t("pay.result.no_invoices")}</p>
        ) : null}
        <div className="space-y-2 border-t bg-muted/40 px-5 py-3.5">
          {several
            ? selection.connections.map(({ connection, due }) => (
                <div key={connection.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate text-muted-foreground">
                    {connection.name}
                    {connection.sid ? ` · ${connection.sid}` : null}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">
                    <DisplayCount amount={due / 100} formatCurrency />
                  </span>
                </div>
              ))
            : null}
          <div
            className={cn(
              "flex items-center justify-between gap-2 text-base font-bold",
              several && selection.connections.length > 0 && "border-t border-dashed pt-2",
            )}
          >
            <span>{t(allBillIds.length > 1 ? "pay.multi.total_selected" : "pay.result.total_due")}</span>
            <span className="tabular-nums">
              <DisplayCount amount={total} formatCurrency />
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

      {/* Stays at the bottom of the screen (or dialog) while the bills scroll. The note keeps its height. */}
      <div className="sticky bottom-0 z-10 -mx-4 space-y-1.5 border-t bg-background/95 px-4 pb-4 pt-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <MyButton
          type="button"
          variant="default"
          size="lg"
          className="w-full"
          onClick={handlePayBkash}
          disabled={isCreating || !canPay}
          icon={false}
          data-testid="pay-bkash"
        >
          {isCreating ? (
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          ) : (
            <BkashIcon />
          )}
          {isCreating ? t("pay.bkash.creating") : t("pay.multi.pay_button", { amount: formatMoney(total) })}
        </MyButton>
        <p className="min-h-8 text-center text-xs text-muted-foreground" aria-live="polite">
          {!canPay
            ? allBillIds.length > 0
              ? t("pay.multi.select_one")
              : null
            : [
                !canChoose && allBillIds.length > 1 ? t("pay.multi.all_bills_note") : null,
                selection.connections.length > 1
                  ? t("pay.multi.one_payment_note", { count: selection.connections.length })
                  : t("pay.result.bkash_redirect_note"),
              ]
                .filter(Boolean)
                .join(" ")}
        </p>
      </div>
    </div>
  );
}
