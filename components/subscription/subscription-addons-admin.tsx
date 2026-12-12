"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import { CompanySubscriptionRow } from "@/components/subscription/company-subscription-type";
import SubscriptionAddonTerms from "@/components/subscription/subscription-addon-terms";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { useFetch } from "@/app/actions";
import { apiErrorText } from "@/lib/helper/helper";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

interface FeatureOption {
  id: string;
  name: string;
  /** Only an add-on ("addon") has prices a subscriber may be given terms on. */
  kind?: string | null;
}

type Props = {
  row: CompanySubscriptionRow;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/**
 * The platform's view of one subscription's add-ons: take one away (the subscriber falls back to
 * its plan for that feature) or give a feature free of charge.
 */
export default function SubscriptionAddonsAdmin({ row, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data, isLoading } = useApiQuery<PaginatedApiResponse<FeatureOption>>({
    queryKey: ["features", "addon-options"],
    url: "features",
    enabled: open === true,
  });

  const give = useApiMutation<unknown, { feature_id: string }>({
    url: `/company-subscriptions/${row.id}/addons`,
    method: "POST",
    invalidateKeys: "company-subscriptions",
    successMessage: "subscription.company.addon_given",
  });

  const remove = useMutation({
    mutationFn: async (addonId: string) => {
      const response = await useFetch({ url: `/company-subscriptions/${row.id}/addons/${addonId}`, method: "DELETE" });
      if (!response?.success) throw response;
      return response;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["company-subscriptions"] });
      toast.success(t("subscription.addons.removed"));
    },
    onError: (error) => toast.error(apiErrorText(error, t, "common.request_failed")),
    onSettled: () => setBusyId(null),
  });

  const addons = row.addons ?? [];
  const held = new Set(addons.map((addon) => addon.feature?.id));
  const included = new Set((row.plan?.features ?? []).map((feature) => feature.id));
  const options = (data?.data?.data ?? []).filter((feature) => !held.has(feature.id) && !included.has(feature.id));
  const pending = give.isPending || remove.isPending;

  return (
    <MyDialog
      size="3xl"
      title="subscription.company.addons"
      description="subscription.company.addons_description"
      open={open}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">{t("subscription.addons.yours")}</h3>
          {addons.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("subscription.company.no_addons")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {addons.map((addon) => (
                <li key={addon.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {addon.feature?.name ?? "—"}
                    <MyBadge type={addon.status === "active" ? "success" : addon.status === "trial" ? "info" : "warning"} variant="soft" size="sm">
                      {t(`subscription.addons.status.${addon.status}`)}
                    </MyBadge>
                    <MyBadge type="info" variant="soft" size="sm">
                      {t(`subscription.addons.source.${addon.source}`, { defaultValue: addon.source })}
                    </MyBadge>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      {addon.source === "purchase" && addon.price > 0
                        ? t("subscription.addons.price_month", { amount: addon.price })
                        : t("subscription.addons.free")}
                    </span>
                    <MyButton
                      action="delete"
                      size="sm"
                      title="subscription.addons.remove"
                      disabled={pending}
                      loading={busyId === addon.id}
                      onClick={() => {
                        setBusyId(addon.id);
                        remove.mutate(addon.id);
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">{t("subscription.company.give_free")}</h3>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
          ) : options.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("subscription.company.no_more_features")}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {options.map((feature) => (
                <li key={feature.id}>
                  <MyButton
                    action="add"
                    size="sm"
                    disabled={pending}
                    loading={busyId === feature.id}
                    onClick={() => {
                      setBusyId(feature.id);
                      give.mutate({ feature_id: feature.id }, { onSettled: () => setBusyId(null) });
                    }}
                  >
                    {feature.name}
                  </MyButton>
                </li>
              ))}
            </ul>
          )}
        </section>

        <SubscriptionAddonTerms
          subscriptionId={row.id}
          enabled={open === true}
          features={(data?.data?.data ?? []).filter((feature) => feature.kind === "addon" && !included.has(feature.id))}
        />
      </div>
    </MyDialog>
  );
}
