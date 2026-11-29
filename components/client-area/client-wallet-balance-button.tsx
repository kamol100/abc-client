"use client";

import { Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DisplayMoney from "@/components/display-money";
import { MyButton } from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientInvoicePayment } from "@/components/client-area/use-client-invoice-payment";

/** The client's own wallet balance in the portal header. Looks the same as the staff balance button. */
export function ClientWalletBalanceButton() {
  const { t } = useTranslation();
  const { payment, isLoading } = useClientInvoicePayment();

  return (
    <MyButton
      url="/client/payments"
      variant="outline"
      size="sm"
      tooltip={t("wallet.my_balance")}
      aria-label={t("wallet.my_balance")}
      className="h-9 shrink-0 rounded-[var(--radius)] border-border bg-background px-2.5 font-normal text-foreground shadow-none hover:bg-accent hover:text-foreground"
    >
      <Wallet className="text-muted-foreground" aria-hidden />
      <span className="hidden text-xs text-muted-foreground sm:inline">
        {t("wallet.balance.label")}
      </span>
      <span className="inline-flex min-w-16 shrink-0 items-center justify-end">
        {isLoading ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <DisplayMoney
            amount={payment?.wallet_balance ?? 0}
            formatCurrency
            className="text-sm font-semibold"
          />
        )}
      </span>
    </MyButton>
  );
}

export default ClientWalletBalanceButton;
