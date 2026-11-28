"use client";

import type { FC } from "react";
import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { MyButton } from "@/components/my-button";
import useApiMutation from "@/hooks/use-api-mutation";

/**
 * Records a payment bKash has received but the books do not show yet.
 * The API only asks bKash how the payment stands; it never charges again.
 */
export const BkashPaymentRetry: FC<{ id: string }> = ({ id }) => {
  const { t } = useTranslation();
  const retry = useApiMutation<unknown, Record<string, never>>({
    url: `bkash-payments/${id}/retry`,
    successMessage: "bkash_payment.retry_success",
    invalidateKeys: "bkash-payments",
  });

  return (
    <MyButton
      type="button"
      variant="outline"
      size="sm"
      icon={false}
      loading={retry.isPending}
      disabled={retry.isPending}
      onClick={() => retry.mutate({})}
    >
      <RotateCw className="size-4" aria-hidden />
      {t("bkash_payment.retry")}
    </MyButton>
  );
};
