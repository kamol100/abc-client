"use client";

import { useTranslation } from "react-i18next";
import type { SelectOption, SelectedOptionHint } from "@/components/form-builder/types";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

const isKnownBalance = (balance: unknown): balance is number | string =>
    typeof balance === "number" || (typeof balance === "string" && balance !== "");

/** "Current Balance: ৳1,220" under a field, or "unavailable" when unknown. */
export const FundBalanceHint = ({
    balance,
    label = "fund_transaction.current_balance",
    className,
}: {
    balance: unknown;
    /** Translation key shown before the amount. */
    label?: string;
    className?: string;
}) => {
    const { t } = useTranslation();

    return (
        <p className={cn("text-sm text-muted-foreground", className)}>
            {t(label)}:{" "}
            {isKnownBalance(balance) ? `৳${formatMoney(balance)}` : t("fund_transaction.balance_unavailable")}
        </p>
    );
};

/**
 * The chosen fund's balance beside the field's label: "Fund   Balance: ৳6,705". It sits
 * in the label's own line, so choosing a fund moves nothing. Nothing is drawn when no
 * fund is chosen or its balance is not known yet.
 */
const SelectedFundBalance = ({ selected }: { selected: SelectOption | null }) => {
    const { t } = useTranslation();
    const balance = selected?.meta?.balance;

    if (!isKnownBalance(balance)) return null;

    return (
        <span
            className="font-normal normal-case text-muted-foreground"
            data-testid="fund-balance"
            aria-live="polite"
        >
            {t("fund.balance.label")}: ৳{formatMoney(balance)}
        </span>
    );
};

/**
 * `selectedHint` for every dropdown that lists funds from `/dropdown-funds`: the record
 * of each fund carries its `balance`, and the chosen one is shown beside the label.
 */
export const fundBalanceHint: SelectedOptionHint = (selected) => <SelectedFundBalance selected={selected} />;
