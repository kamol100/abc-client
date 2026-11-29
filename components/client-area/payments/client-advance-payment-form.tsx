"use client";

import { FC, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { zodResolver } from "@hookform/resolvers/zod";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import InputField from "@/components/form/input-field";
import { Form } from "@/components/ui/form";
import { BkashIcon } from "@/components/bkash-payment/bkash-icon";
import { useBkashPayment } from "@/components/bkash-payment/use-bkash-payment";
import { useClientInvoicePayment } from "@/components/client-area/use-client-invoice-payment";
import {
  advanceInvoiceTrack,
  clientAdvancePaymentSchema,
  type ClientAdvancePaymentInput,
} from "@/components/client-area/payments/client-advance-payment";
import { formatMoney, toNumber } from "@/lib/helper/helper";

/**
 * The client pays by bKash from the payments page. Due bills are cleared first
 * (oldest first, by the API); what is left stays in the client's balance.
 */
export const ClientAdvancePaymentForm: FC = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const submitRef = useRef<HTMLInputElement>(null);
  const { payment } = useClientInvoicePayment();
  const { startPayment, isCreating } = useBkashPayment();
  const due = toNumber(payment?.total_due);

  const schema = useMemo(() => clientAdvancePaymentSchema(due), [due]);
  const form = useForm<ClientAdvancePaymentInput>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { amount: 0 },
  });

  const onSubmit = (values: ClientAdvancePaymentInput) => {
    if (!payment) return;
    void startPayment({
      clientId: payment.id,
      amount: Number(values.amount),
      invoiceTrack: advanceInvoiceTrack(payment.invoice.map((invoice) => invoice.invoice_id)),
      returnTarget: "client-payments",
    });
  };

  return (
    <MyDialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) form.reset({ amount: 0 });
      }}
      size="md"
      title="wallet.advance_payment_title"
      trigger={
        <MyButton size="default" variant="default" disabled={!payment}>
          <BkashIcon />
          {t("wallet.pay_with_bkash")}
        </MyButton>
      }
      footer={({ close }) => (
        <>
          <MyButton type="button" variant="outline" onClick={close}>
            {t("common.cancel")}
          </MyButton>
          <MyButton
            type="button"
            variant="default"
            onClick={() => submitRef.current?.click()}
            loading={isCreating}
          >
            <BkashIcon />
            {t("wallet.pay_with_bkash")}
          </MyButton>
        </>
      )}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-2 py-4">
            <InputField
              name="amount"
              type="number"
              label={{ labelText: "wallet.amount.label", mandatory: true }}
              placeholder="wallet.amount.placeholder"
            />
            <p className="text-sm text-muted-foreground">
              {due > 0
                ? t("wallet.client_advance.hint_due", { due: formatMoney(due) })
                : t("wallet.client_advance.hint")}
            </p>
          </div>
          <input ref={submitRef} type="submit" className="hidden" />
        </form>
      </Form>
    </MyDialog>
  );
};

export default ClientAdvancePaymentForm;
