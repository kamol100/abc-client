"use client";

import { MessageSquare, Wallet } from "lucide-react";
import { FC } from "react";
import { useTranslation } from "react-i18next";
import DisplayMoney from "@/components/display-money";
import { MyButton } from "@/components/my-button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/context/app-provider";
import { useMyWallet } from "@/hooks/use-my-wallet";
import { cn } from "@/lib/utils";

type MyWalletProps = {
  label?: boolean;
  labelKey?: string;
  className?: string;
  amountClassName?: string;
  loadingClassName?: string;
};

const MyWallet: FC<MyWalletProps> = ({
  label = true,
  labelKey = "wallet.balance.label",
  className,
  amountClassName,
  loadingClassName,
}) => {
  const { t } = useTranslation();
  const { balance, isLoading } = useMyWallet();

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      {label && (
        <span className="text-sm text-muted-foreground">
          {t(labelKey)}:
        </span>
      )}

      {isLoading ? (
        <Skeleton className={cn("h-6 w-24", loadingClassName)} />
      ) : (
        <DisplayMoney
          amount={balance}
          animate
          formatCurrency
          className={cn("font-semibold text-primary tabular-nums", amountClassName)}
        />
      )}
    </div>
  );
};

/** The top bar balance fetches again on this interval. */
const BALANCE_REFRESH_MS = 3 * 60 * 1000;

export function WalletBalanceButton() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canViewWallet = hasPermission("wallets.my");
  const { balance, smsBalance, isLoading } = useMyWallet(canViewWallet, { refreshEveryMs: BALANCE_REFRESH_MS });
  const label = `${t("wallet.my_balance")} · ${t("wallet.sms_balance.label")}`;

  if (!canViewWallet) {
    return null;
  }

  return (
    <MyButton
      url="/my-wallets"
      variant="outline"
      size="sm"
      tooltip={label}
      aria-label={label}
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
            amount={balance}
            formatCurrency
            className="text-sm font-semibold"
          />
        )}
      </span>
      {/* The SMS balance beside it: its own fixed slot, so the bar does not move when it loads. */}
      <span className="hidden items-center gap-1.5 border-l border-border pl-2 md:inline-flex">
        <MessageSquare className="text-muted-foreground" aria-hidden />
        <span className="hidden text-xs text-muted-foreground lg:inline">
          {t("wallet.balance_type.short.sms")}
        </span>
        <span className="inline-flex min-w-14 shrink-0 items-center justify-end">
          {isLoading ? (
            <Skeleton className="h-4 w-14" />
          ) : (
            <DisplayMoney
              amount={smsBalance}
              formatCurrency
              className="text-sm font-semibold"
            />
          )}
        </span>
      </span>
    </MyButton>
  );
}

export default MyWallet;
