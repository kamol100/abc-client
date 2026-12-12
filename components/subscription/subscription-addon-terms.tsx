"use client";

import { useEffect, useMemo } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import InputField from "@/components/form/input-field";
import MyButton from "@/components/my-button";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";

const TERM_KEYS = ["price", "discount_percent", "discount_months", "trial_days"] as const;
type TermKey = (typeof TERM_KEYS)[number];
type Terms = Record<TermKey, number | null>;

interface OwnTerms extends Terms {
  feature_id: string;
}

interface Offer extends Record<TermKey, number> {
  id: string;
}

interface TermsPayload {
  offers: Offer[];
  terms: OwnTerms[];
}

const EMPTY: Terms = { price: null, discount_percent: null, discount_months: null, trial_days: null };
const LIMITS: Record<TermKey, number> = { price: 10_000_000, discount_percent: 100, discount_months: 120, trial_days: 365 };

const sameTerms = (a: Terms, b: Terms) => TERM_KEYS.every((key) => a[key] === b[key]);

/** A box as typed: empty is "as the add-on offers it", otherwise a whole number within the term's limit. */
const termValue = (key: TermKey, raw: unknown): number | null =>
  raw === "" || raw === null || raw === undefined ? null : Math.min(LIMITS[key], Math.max(0, Math.floor(Number(raw)) || 0));

/** The typed boxes, by feature id then term. */
type TermsForm = { terms: Record<string, Partial<Record<TermKey, number | string | null>>> };

type Props = {
  subscriptionId: string;
  enabled: boolean;
  /** Every add-on the subscriber's plan does not include. */
  features: Array<{ id: string; name: string }>;
};

/**
 * The add-on terms of one company or reseller: its own monthly price, percent off for the first
 * months, and free trial days. An empty box means "as the add-on offers it" (shown as the placeholder).
 * Terms on an add-on not sold to this kind of subscriber offer it to this subscriber alone.
 */
export default function SubscriptionAddonTerms({ subscriptionId, enabled, features }: Props) {
  const { t } = useTranslation();
  const queryKey = "subscription-addon-terms";
  const { data, isLoading } = useApiQuery<ApiResponse<TermsPayload>>({
    queryKey: [queryKey, subscriptionId],
    url: `company-subscriptions/${subscriptionId}/addon-terms`,
    pagination: false,
    enabled,
  });

  const saved = useMemo(() => {
    const byFeature: Record<string, Terms> = {};
    for (const term of data?.data?.terms ?? []) {
      byFeature[term.feature_id] = {
        price: term.price,
        discount_percent: term.discount_percent,
        discount_months: term.discount_months,
        trial_days: term.trial_days,
      };
    }
    return byFeature;
  }, [data]);
  const form = useForm<TermsForm>({ defaultValues: { terms: {} } });
  useEffect(() => form.reset({ terms: saved }), [form, saved]);
  const typed = useWatch({ control: form.control, name: "terms" });
  const draft = useMemo(() => {
    const byFeature: Record<string, Terms> = {};
    for (const [featureId, boxes] of Object.entries(typed ?? {})) {
      byFeature[featureId] = Object.fromEntries(TERM_KEYS.map((key) => [key, termValue(key, boxes?.[key])])) as Terms;
    }
    return byFeature;
  }, [typed]);

  const offers = useMemo(
    () => Object.fromEntries((data?.data?.offers ?? []).map((offer) => [offer.id, offer])),
    [data],
  );

  const save = useApiMutation<unknown, { terms: OwnTerms[] }>({
    url: `company-subscriptions/${subscriptionId}/addon-terms`,
    method: "PUT",
    invalidateKeys: `${queryKey},company-subscriptions`,
    successMessage: "subscription.addon_terms.saved",
  });

  const changed = features.filter((feature) => !sameTerms(draft[feature.id] ?? EMPTY, saved[feature.id] ?? EMPTY));

  return (
    <FormProvider {...form}>
      <section className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">{t("subscription.addon_terms.title")}</h3>
        <p className="text-xs text-muted-foreground">{t("subscription.addon_terms.description")}</p>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[36rem] text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">{t("subscription.features")}</th>
                  {TERM_KEYS.map((key) => (
                    <th key={key} className="px-2 py-2 font-medium">
                      {t(`subscription.addon_terms.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {features.map((feature) => (
                  <tr key={feature.id} className="border-t border-border">
                    <td className="px-3 py-2">
                      {feature.name}
                      {!offers[feature.id] && (
                        <span className="block text-xs text-muted-foreground">{t("subscription.addon_terms.not_offered")}</span>
                      )}
                    </td>
                    {TERM_KEYS.map((key) => (
                      <td key={key} className="px-2 py-1.5">
                        <label className="sr-only" htmlFor={`terms.${feature.id}.${key}`}>
                          {`${feature.name}: ${t(`subscription.addon_terms.${key}`)}`}
                        </label>
                        <InputField
                          name={`terms.${feature.id}.${key}`}
                          type="number"
                          className="w-24"
                          // What applies when the box is empty: the add-on's own value.
                          placeholder={String(offers[feature.id]?.[key] ?? 0)}
                          disabled={save.isPending}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex justify-end">
          <MyButton
            action="save"
            variant="default"
            size="sm"
            title="common.save"
            disabled={changed.length === 0 || save.isPending}
            loading={save.isPending}
            onClick={() =>
              save.mutate({
                terms: changed.map((feature) => ({ feature_id: feature.id, ...(draft[feature.id] ?? EMPTY) })),
              })
            }
          />
        </div>
      </section>
    </FormProvider>
  );
}
