"use client";

import { type LucideIcon, MessageSquare, Wallet } from "lucide-react";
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

/** One balance in the top bar button: icon and short label on the left, amount on the right. */
function BalanceRow({
  icon: Icon,
  label,
  amount,
  hidden = false,
}: {
  icon: LucideIcon;
  label: string;
  amount: number;
  /** The repeated first row that closes the loop: screen readers skip it. */
  hidden?: boolean;
}) {
  return (
    <span className="flex h-9 w-full shrink-0 items-center justify-between gap-2" aria-hidden={hidden || undefined}>
      <span className="inline-flex items-center gap-2">
        <Icon className="text-muted-foreground" aria-hidden />
        <span className="hidden text-xs text-muted-foreground sm:inline">{label}</span>
      </span>
      <DisplayMoney amount={amount} formatCurrency className="text-sm font-semibold" />
    </span>
  );
}

/**
 * The wallet button of the top bar. It shows one balance at a time:
 * - both above 0: the account and SMS balance take turns, sliding up;
 * - one of them 0: only the other, still;
 * - both 0: the account balance, still.
 * The slot keeps one width and height, so nothing in the bar moves.
 */
export function WalletBalanceButton() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canViewWallet = hasPermission("wallets.my");
  const { balance, smsBalance, isLoading } = useMyWallet(canViewWallet, { refreshEveryMs: BALANCE_REFRESH_MS });

  if (!canViewWallet) {
    return null;
  }

  const account = { icon: Wallet, label: t("wallet.balance.label"), amount: balance };
  const sms = { icon: MessageSquare, label: t("wallet.balance_type.short.sms"), amount: smsBalance };
  const takesTurns = balance > 0 && smsBalance > 0;
  const single = smsBalance > 0 && balance <= 0 ? sms : account;
  const label = takesTurns
    ? `${t("wallet.my_balance")} · ${t("wallet.sms_balance.label")}`
    : single === sms
      ? t("wallet.sms_balance.label")
      : t("wallet.my_balance");

  return (
    <MyButton
      url="/my-wallets"
      variant="outline"
      size="sm"
      tooltip={label}
      aria-label={label}
      className="h-9 shrink-0 rounded-[var(--radius)] border-border bg-background px-2.5 font-normal text-foreground shadow-none hover:bg-accent hover:text-foreground"
    >
      <span className="block h-9 w-28 overflow-hidden sm:w-48" data-testid="wallet-balance-slot">
        {isLoading ? (
          <span className="flex h-9 items-center justify-between gap-2">
            <Wallet className="text-muted-foreground" aria-hidden />
            <Skeleton className="h-4 w-20" />
          </span>
        ) : takesTurns ? (
          // Three rows, the first one repeated at the end, so the loop restarts without a jump.
          <span className="flex animate-balance-roll flex-col motion-reduce:animate-none" data-testid="wallet-balance-roll">
            <BalanceRow {...account} />
            <BalanceRow {...sms} />
            <BalanceRow {...account} hidden />
          </span>
        ) : (
          <BalanceRow {...single} />
        )}
      </span>
    </MyButton>
  );
}

export default MyWallet;
