"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import { DeleteModal } from "@/components/delete-modal";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import SubscriptionPayDialog from "@/components/subscription/subscription-pay-dialog";
import useApiMutation from "@/hooks/use-api-mutation";

export interface SubscriptionAddon {
  id: string;
  status: "pending" | "active" | "trial" | "trial_ended";
  source: "purchase" | "platform" | "legacy";
  price: number;
  discount_percent?: number;
  discount_until?: string | null;
  trial_ends_at?: string | null;
  invoice_id: string | null;
  feature: { id: string; key: string; name: string; description: string | null } | null;
}

export interface AvailableAddon {
  id: string;
  key: string;
  name: string;
  description: string | null;
  price: number;
  /** Percent off for the first months after adding (0 months: no end). */
  discount_percent: number;
  discount_months: number;
  /** Free days before buying; 0 when none is offered or the trial was used. */
  trial_days: number;
  trial_ended?: boolean;
}

interface EnrollResult {
  addon_id: string;
  status: "pending" | "active";
  invoice_id: string | null;
}

/** Everything that shows the plan, its invoices or what the user may open. */
const REFRESH_KEYS = "my-subscription,my-subscription-invoices,my-subscription-payable,settings";

function Price({ amount, discountPercent = 0 }: { amount: number; discountPercent?: number }) {
  const { t } = useTranslation();
  const discounted = discountPercent > 0 && amount > 0;
  const charged = discounted ? Math.round((amount * (100 - discountPercent)) / 100) : amount;

  return (
    <span className="flex items-baseline gap-2 whitespace-nowrap text-sm">
      {discounted && <s className="text-muted-foreground">৳{amount}</s>}
      <span className="font-semibold text-primary">
        {charged > 0 ? t("subscription.addons.price_month", { amount: charged }) : t("subscription.addons.free")}
      </span>
    </span>
  );
}

/** "50% off for 3 months" / "50% off until 2027-02-28" / "50% off". */
function DiscountNote({ percent, months, until }: { percent: number; months?: number; until?: string | null }) {
  const { t } = useTranslation();
  if (percent <= 0) return null;

  const text = until
    ? t("subscription.addons.discount_until", { percent, date: until })
    : months && months > 0
      ? t("subscription.addons.discount_months", { percent, count: months })
      : t("subscription.addons.discount", { percent });

  return (
    <MyBadge type="success" variant="soft" size="sm">
      {text}
    </MyBadge>
  );
}

const STATUS_TONE: Record<SubscriptionAddon["status"], "success" | "warning" | "info" | "decline"> = {
  active: "success",
  pending: "warning",
  trial: "info",
  trial_ended: "decline",
};

interface SubscriptionAddonsProps {
  addons: SubscriptionAddon[];
  available: AvailableAddon[];
  /** Only who manages the subscription adds or removes a feature; the others read the list. */
  canManage: boolean;
  /** Adding a feature waits until the subscription invoice is paid. */
  inGoodStanding: boolean;
}

export default function SubscriptionAddons({
  addons,
  available,
  canManage,
  inGoodStanding,
}: SubscriptionAddonsProps) {
  const { t } = useTranslation();
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SubscriptionAddon | null>(null);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  const enroll = useApiMutation<EnrollResult | undefined, { feature_id: string }>({
    url: "my-subscription/addons",
    method: "POST",
    invalidateKeys: REFRESH_KEYS,
    defaultErrorMessage: "subscription.addons.errors.failed",
    onSuccess: (result) => {
      const invoiceId = result?.invoice_id;
      // A paid feature starts when its invoice is paid: go straight to paying it.
      if (invoiceId) setPayInvoiceId(invoiceId);
    },
  });

  const trial = useApiMutation<unknown, { feature_id: string }>({
    url: "my-subscription/addons/trial",
    method: "POST",
    invalidateKeys: REFRESH_KEYS,
    successMessage: "subscription.addons.trial_started",
    defaultErrorMessage: "subscription.addons.errors.failed",
  });

  const onEnroll = (featureId: string) => {
    setEnrollingId(featureId);
    enroll.mutate({ feature_id: featureId }, { onSettled: () => setEnrollingId(null) });
  };

  const onTrial = (featureId: string) => {
    setEnrollingId(`trial-${featureId}`);
    trial.mutate({ feature_id: featureId }, { onSettled: () => setEnrollingId(null) });
  };

  // A trial that ended is offered again under "Available to add", so it is not listed twice.
  const held = addons.filter((addon) => addon.status !== "trial_ended");
  const busy = enroll.isPending || trial.isPending;

  if (held.length === 0 && available.length === 0) return null;

  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1">
        <h2 className="text-base font-medium">{t("subscription.addons.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("subscription.addons.description")}</p>
      </div>

      {held.length > 0 && (
        <section className="space-y-2" aria-label={t("subscription.addons.yours")}>
          <h3 className="text-sm font-medium text-muted-foreground">{t("subscription.addons.yours")}</h3>
          <ul className="divide-y divide-border rounded-md border border-border">
            {held.map((addon) => (
              <li key={addon.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{addon.feature?.name ?? "—"}</span>
                    <MyBadge type={STATUS_TONE[addon.status]} variant="soft" size="sm">
                      {addon.status === "trial" && addon.trial_ends_at
                        ? t("subscription.addons.trial_until", { date: addon.trial_ends_at })
                        : t(`subscription.addons.status.${addon.status}`)}
                    </MyBadge>
                    {addon.status === "active" && (
                      <DiscountNote percent={addon.discount_percent ?? 0} until={addon.discount_until} />
                    )}
                    {addon.source === "legacy" && (
                      <MyBadge type="info" variant="soft" size="sm">
                        {t("subscription.addons.legacy")}
                      </MyBadge>
                    )}
                  </div>
                  {addon.invoice_id && addon.status !== "active" && (
                    <p className="text-xs text-muted-foreground">{t("subscription.addons.pending_hint")}</p>
                  )}
                  {addon.status === "trial" && !addon.invoice_id && (
                    <p className="text-xs text-muted-foreground">{t("subscription.addons.trial_hint")}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Price amount={addon.price} discountPercent={addon.status === "active" ? addon.discount_percent : 0} />
                  {canManage && addon.status === "trial" && !addon.invoice_id && addon.feature && (
                    <MyButton
                      action="add"
                      icon={false}
                      variant="default"
                      size="sm"
                      title="subscription.addons.buy"
                      disabled={!inGoodStanding || busy}
                      loading={enrollingId === addon.feature.id}
                      onClick={() => addon.feature && onEnroll(addon.feature.id)}
                    />
                  )}
                  {canManage && addon.status !== "active" && addon.invoice_id && (
                    <MyButton
                      action="save"
                      icon={false}
                      variant="default"
                      size="sm"
                      title="subscription.invoices.pay"
                      onClick={() => setPayInvoiceId(addon.invoice_id)}
                    />
                  )}
                  {canManage && (
                    <MyButton
                      action="cancel"
                      size="sm"
                      title={addon.status === "pending" ? "subscription.addons.withdraw" : addon.status === "trial" ? "subscription.addons.end_trial" : "subscription.addons.remove"}
                      onClick={() => setRemoving(addon)}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {available.length > 0 && (
        <section className="space-y-2" aria-label={t("subscription.addons.available")}>
          <h3 className="text-sm font-medium text-muted-foreground">{t("subscription.addons.available")}</h3>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {available.map((feature) => (
              <li
                key={feature.id}
                className="flex flex-col justify-between gap-3 rounded-md border border-border p-3"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium">{feature.name}</span>
                    <Price amount={feature.price} discountPercent={feature.discount_percent} />
                  </div>
                  {feature.description && (
                    <p className="text-xs text-muted-foreground">{feature.description}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <DiscountNote percent={feature.discount_percent} months={feature.discount_months} />
                    {feature.trial_ended && (
                      <MyBadge type="decline" variant="soft" size="sm">
                        {t("subscription.addons.status.trial_ended")}
                      </MyBadge>
                    )}
                  </div>
                </div>
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    <MyButton
                      action="add"
                      size="sm"
                      title={feature.price > 0 ? "subscription.addons.add_and_pay" : "subscription.addons.add"}
                      disabled={!inGoodStanding || busy}
                      loading={enrollingId === feature.id}
                      onClick={() => onEnroll(feature.id)}
                    />
                    {feature.trial_days > 0 && (
                      <MyButton
                        action="add"
                        icon={false}
                        size="sm"
                        disabled={!inGoodStanding || busy}
                        loading={enrollingId === `trial-${feature.id}`}
                        onClick={() => onTrial(feature.id)}
                      >
                        {t("subscription.addons.try_free", { count: feature.trial_days })}
                      </MyButton>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {canManage && !inGoodStanding && (
            <p className="text-sm text-destructive" role="alert">
              {t("subscription.addons.errors.expired")}
            </p>
          )}
          {!canManage && (
            <p className="text-xs text-muted-foreground">{t("subscription.addons.admin_only")}</p>
          )}
        </section>
      )}

      <SubscriptionPayDialog
        open={payInvoiceId !== null}
        invoiceId={payInvoiceId}
        onOpenChange={(open) => {
          if (!open) setPayInvoiceId(null);
        }}
      />
      <DeleteModal
        api_url={`my-subscription/addons/${removing?.id ?? ""}`}
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        keys={REFRESH_KEYS}
        message="subscription.addons.removed"
        buttonText={removing?.status === "pending" ? "subscription.addons.withdraw" : removing?.status === "trial" ? "subscription.addons.end_trial" : "subscription.addons.remove"}
        confirmMessage={
          removing?.status === "pending"
            ? "subscription.addons.confirm_withdraw"
            : removing?.status === "trial"
              ? "subscription.addons.confirm_end_trial"
              : "subscription.addons.confirm_remove"
        }
      />
    </Card>
  );
}
