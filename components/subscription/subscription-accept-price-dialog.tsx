"use client";

import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import type { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import useApiMutation from "@/hooks/use-api-mutation";
import type { ApiResponse } from "@/hooks/use-api-query";

type Props = {
  row: CompanySubscriptionRow;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/**
 * A subscriber keeps the price it was sold at until the platform moves it to today's list price
 * (⚙ → Use today's price). Its next bill uses the new price.
 */
export default function SubscriptionAcceptPriceDialog({ row, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const accept = useApiMutation<ApiResponse<unknown>>({
    url: `/company-subscriptions/${row.id}/accept-price`,
    method: "POST",
    invalidateKeys: "company-subscriptions",
    successMessage: "subscription.price.accepted",
  });
  const period = t(`subscription.period.${row.billing_period ?? "month"}`);

  return (
    <MyDialog
      size="md"
      title="subscription.price.accept_title"
      open={open}
      onOpenChange={onOpenChange}
      showFooter
      confirmText="subscription.price.accept"
      // Awaited: the dialog closes once the price is saved and stays open on an error.
      onConfirm={async () => {
        await accept.mutateAsync(undefined);
      }}
      loading={accept.isPending}
      preventCloseOnLoading
    >
      <div className="space-y-3 text-sm">
        <p>{t("subscription.price.accept_detail", { name: row.reseller?.name ?? row.company?.name ?? "" })}</p>
        <div className="grid grid-cols-2 gap-3 rounded-md border bg-muted/40 p-3">
          <div>
            <div className="text-xs text-muted-foreground">{t("subscription.price.locked")}</div>
            <div className="font-medium tabular-nums">
              ৳{(row.locked_price ?? 0).toLocaleString()} / {period}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">{t("subscription.price.list")}</div>
            <div className="font-medium tabular-nums">
              ৳{(row.list_price ?? 0).toLocaleString()} / {period}
            </div>
          </div>
        </div>
      </div>
    </MyDialog>
  );
}
