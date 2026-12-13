"use client";

import { useFetch } from "@/app/actions";
import {
  isClientAudience,
  isStaffAudience,
  targetChoiceType,
  type NoticeAuthorConfig,
  type NoticeReach,
} from "@/components/notice-authoring/notice-authoring-type";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { formatMoney } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 400;

const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

/** The audience part of the form, as the reach count reads it. Null until an audience is chosen. */
export function reachPayload(values: Record<string, unknown>, author: NoticeAuthorConfig): Record<string, unknown> | null {
  const audience = typeof values.audience === "string" ? values.audience : "";
  if (!audience) return null;
  // Chosen tenants or resellers: nothing to count until one is picked.
  if (targetChoiceType(audience) && list(values.target_ids).length === 0) return null;
  const staff = isStaffAudience(audience);
  const payload: Record<string, unknown> = {
    audience,
    target_ids: targetChoiceType(audience) ? list(values.target_ids) : [],
    client_filter:
      audience === "client_group"
        ? { zone_ids: list(values.zone_ids), package_ids: list(values.package_ids), network_ids: list(values.network_ids) }
        : null,
    // The count is of accounts; who inside an account sees it does not change it.
    staff_scope: "all",
  };
  if (author.kind === "company") payload.include_reseller_clients = isClientAudience(audience) && values.include_reseller_clients === true;
  if (author.kind === "platform") payload.subscription_states = staff ? list(values.subscription_states) : [];
  // SMS cost: priced from the message, so the text goes along only while SMS is ticked.
  if (author.kind !== "platform" && isClientAudience(audience) && values.sms === true) {
    payload.sms = true;
    payload.title_en = typeof values.title_en === "string" ? values.title_en.trim() : "";
    payload.body_en = typeof values.body_en === "string" ? values.body_en.trim() : "";
  }

  return payload;
}

/** "SMS to 98 numbers, about ৳196", or why it cannot go. */
export function smsQuoteText(sms: NoticeReach["sms"], t: TFunction): string | null {
  if (!sms) return null;
  if (sms.blocked) return t("notice_authoring.reach.sms_blocked");
  const text = t("notice_authoring.reach.sms", { count: sms.recipients, cost: formatMoney(sms.total_cost, 0) });
  return sms.sufficient ? text : `${text} ${t("notice_authoring.reach.sms_low_balance")}`;
}

/** "Reaches 30 accounts right now", worked out by the server from the audience as it is typed. */
export function NoticeReachPreview({ author }: { author: NoticeAuthorConfig }) {
  const { t } = useTranslation();
  const values = useWatch() as Record<string, unknown>;
  const payload = reachPayload(values, author);
  const key = payload ? JSON.stringify(payload) : null;
  const [debounced, setDebounced] = useState(key);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(key), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [key]);

  const reach = useQuery<NoticeReach>({
    queryKey: ["notice-reach", author.api, debounced],
    enabled: debounced !== null,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const result = await useFetch({ url: `/${author.api}/reach`, method: "POST", data: JSON.parse(debounced ?? "{}") });
      if (!result?.success) throw new Error("reach");
      return result.data as NoticeReach;
    },
    retry: false,
  });

  let text = t("notice_authoring.reach.choose");
  if (debounced !== null && reach.data) {
    text = isClientAudience(payload?.audience)
      ? t("notice_authoring.reach.clients", { count: reach.data.clients })
      : t("notice_authoring.reach.accounts", { count: reach.data.accounts });
    const sms = smsQuoteText(reach.data.sms, t);
    if (sms && payload?.sms === true) text = `${text} · ${sms}`;
  } else if (debounced !== null && reach.isError) {
    text = t("notice_authoring.reach.unknown");
  }

  // One fixed line, so the form does not move while the count loads.
  return (
    <p
      aria-live="polite"
      data-testid="notice-reach"
      className="flex h-10 items-center rounded-md bg-muted px-3 text-sm text-foreground/90"
    >
      <span title={text} className={cn("truncate", reach.isFetching && "opacity-60")}>
        {text}
      </span>
    </p>
  );
}
