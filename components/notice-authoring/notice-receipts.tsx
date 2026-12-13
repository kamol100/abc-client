"use client";

import MyButton from "@/components/my-button";
import StatChips, { type StatChip } from "@/components/stat-chips";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NoticeConfirmAction } from "@/components/notice-authoring/notice-confirm-action";
import { NOTICE_LIST_QUERY_KEY } from "@/components/notice-authoring/notice-form";
import { NoticeStatusBadge } from "@/components/notice-authoring/notice-status-badge";
import { audienceSummary, placementSummary, windowSummary } from "@/components/notice-authoring/notice-summary";
import type { NoticeAuthorConfig, NoticeReach, NoticeRow } from "@/components/notice-authoring/notice-authoring-type";
import { usePermissions } from "@/context/app-provider";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { bn, enUS } from "date-fns/locale";
import { CheckCheck, Eye, Hourglass, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

interface ReceiptAccount {
  key: string;
  type: "company" | "reseller";
  name: string;
  seen: number;
  acknowledged: { by: string; at: string } | null;
  last_seen_at: string | null;
}

interface ReceiptPerson {
  name: string;
  account: string | null;
  seen_at: string | null;
  popup_shown_at: string | null;
  dismissed: boolean;
  acknowledged?: boolean;
}

/** How one channel of the notice went: still sending, sent, or refused with the reason. */
interface NoticeChannelDelivery {
  status: "sending" | "sent" | "failed";
  sent: number;
  reason: string | null;
}

export interface NoticeReceiptsData {
  /** An older API sends none. Null for a channel not sent (yet). */
  delivery?: { push: NoticeChannelDelivery | null; sms: NoticeChannelDelivery | null };
  reach: NoticeReach;
  seen: number;
  acknowledged: number;
  accounts: ReceiptAccount[];
  people: ReceiptPerson[];
}

const DELIVERY_REASONS = ["insufficient_balance", "gateway"];

/**
 * What became of the notice's SMS: that it has not gone out yet, how many
 * were queued, or why none went out. A refused SMS is a warning: the author expected it to go.
 */
function SmsDeliveryLine({ sms }: { sms: NoticeChannelDelivery | null | undefined }) {
  const { t } = useTranslation();
  const failed = sms?.status === "failed";
  const reason = sms?.reason && DELIVERY_REASONS.includes(sms.reason) ? sms.reason : "other";

  return (
    <p
      role={failed ? "alert" : undefined}
      data-testid="notice-sms-delivery"
      className={cn(
        "rounded-md border px-3 py-2 text-sm",
        failed ? "border-destructive/30 bg-destructive/10 text-destructive" : "bg-muted/40 text-muted-foreground"
      )}
    >
      {!sms
        ? t("notice_authoring.delivery.sms_waiting")
        : failed
          ? t(`notice_authoring.delivery.sms_failed.${reason}`)
          : t(`notice_authoring.delivery.sms_${sms.status === "sending" ? "sending" : "sent"}`, { count: sms.sent })}
    </p>
  );
}

function when(value: string | null, language: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, "d MMM, HH:mm", { locale: language === "bn" ? bn : enUS });
}

/** Who has seen a notice, and which accounts acknowledged it (acknowledging is per account). */
export function NoticeReceipts({ author, id }: { author: NoticeAuthorConfig; id: string }) {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { hasPermission } = usePermissions();
  const [tab, setTab] = useState<"accounts" | "people">("accounts");
  const [ending, setEnding] = useState(false);

  const notice = useApiQuery<ApiResponse<NoticeRow>>({
    queryKey: [NOTICE_LIST_QUERY_KEY, author.api, "show", id],
    url: `${author.api}/${id}`,
    pagination: false,
  });
  const receipts = useApiQuery<ApiResponse<NoticeReceiptsData>>({
    queryKey: [NOTICE_LIST_QUERY_KEY, author.api, "receipts", id],
    url: `${author.api}/${id}/receipts`,
    pagination: false,
  });
  const row = notice.data?.data;
  const data = receipts.data?.data;
  const clients = row ? ["clients_of", "my_clients", "client_group"].includes(row.audience) : false;
  const loading = notice.isLoading || receipts.isLoading;

  const chips: StatChip[] = clients
    ? [
        { key: "reach", label: "notice_authoring.receipts.clients_reached", icon: Users, amount: data?.reach.clients ?? 0, format: "count" },
        { key: "seen", label: "notice_authoring.receipts.clients_seen", icon: Eye, amount: data?.seen ?? 0, format: "count" },
      ]
    : [
        { key: "reach", label: "notice_authoring.receipts.accounts_reached", icon: Users, amount: data?.reach.accounts ?? 0, format: "count" },
        { key: "seen", label: "notice_authoring.receipts.staff_seen", icon: Eye, amount: data?.seen ?? 0, format: "count" },
        ...(row?.requires_ack
          ? [
              { key: "ack", label: "notice_authoring.receipts.accounts_acknowledged", icon: CheckCheck, amount: data?.acknowledged ?? 0, format: "count" as const },
              {
                key: "waiting",
                label: "notice_authoring.receipts.waiting",
                icon: Hourglass,
                tone: "text-destructive",
                amount: Math.max(0, (data?.accounts.length ?? 0) - (data?.acknowledged ?? 0)),
                format: "count" as const,
              },
            ]
          : []),
      ];

  return (
    <div className="flex flex-col gap-4" data-testid="notice-receipts">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {row ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold">{language === "bn" && row.title_bn ? row.title_bn : row.title_en}</h1>
                <NoticeStatusBadge status={row.display_status} />
              </div>
              <p className="text-sm text-muted-foreground">
                {[audienceSummary(row, author, t), placementSummary(row, t), windowSummary(row, language, t)].join(" · ")}
              </p>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-7 w-72" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </div>
          )}
        </div>
        {row ? (
          <div className="flex flex-wrap gap-2">
            {hasPermission(`${author.api}.edit`) && row.display_status !== "ended" ? (
              <MyButton icon={false} variant="outline" url={`${author.basePath}/edit/${id}`} title="notice_authoring.actions.edit" />
            ) : null}
            {hasPermission(`${author.api}.publish`) && (row.display_status === "active" || row.display_status === "scheduled") ? (
              <MyButton icon={false} variant="outline" className="text-destructive" title="notice_authoring.actions.end" onClick={() => setEnding(true)} />
            ) : null}
          </div>
        ) : null}
      </div>

      <StatChips items={chips} isLoading={loading} />

      {/* Only for a notice that sends SMS; a box of the line's height while it loads, so the table below does not move. */}
      {row?.sms ? data ? <SmsDeliveryLine sms={data.delivery?.sms} /> : <Skeleton className="h-9 w-full" /> : null}

      {!clients ? (
        <div role="tablist" aria-label={t("notice_authoring.receipts.view")} className="flex gap-1">
          {(["accounts", "people"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                "h-8 rounded-md px-3 text-sm font-medium transition-colors",
                tab === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t(`notice_authoring.receipts.by_${key}`)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-lg border bg-card">
        {loading ? (
          <div className="flex flex-col gap-2 p-4" aria-busy="true">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : receipts.isError ? (
          <div className="flex flex-col items-center gap-3 p-8 text-sm text-muted-foreground">
            <p>{t("notice_authoring.receipts.load_failed")}</p>
            <MyButton icon={false} variant="outline" title="notices.actions.retry" onClick={() => void receipts.refetch()} />
          </div>
        ) : !clients && tab === "accounts" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("notice_authoring.receipts.account")}</TableHead>
                <TableHead>{t("notice_authoring.receipts.staff_seen_column")}</TableHead>
                {row?.requires_ack ? <TableHead>{t("notice_authoring.receipts.acknowledged")}</TableHead> : null}
                <TableHead>{t("notice_authoring.receipts.last_seen")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.accounts ?? []).map((account) => (
                <TableRow key={account.key}>
                  <TableCell>
                    <div className="font-medium">{account.name || "—"}</div>
                    <div className="text-xs text-muted-foreground">{t(`notice_authoring.receipts.type.${account.type}`)}</div>
                  </TableCell>
                  <TableCell>{account.seen}</TableCell>
                  {row?.requires_ack ? (
                    <TableCell>
                      {account.acknowledged ? (
                        <>
                          <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
                            {t("notice_authoring.receipts.done")}
                          </span>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {t("notice_authoring.receipts.by", { name: account.acknowledged.by || "—", at: when(account.acknowledged.at, language) })}
                          </div>
                        </>
                      ) : (
                        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                          {t("notice_authoring.receipts.waiting_badge")}
                        </span>
                      )}
                    </TableCell>
                  ) : null}
                  <TableCell className="whitespace-nowrap">{when(account.last_seen_at, language)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t(clients ? "notice_authoring.receipts.client" : "notice_authoring.receipts.staff")}</TableHead>
                {!clients ? <TableHead>{t("notice_authoring.receipts.account")}</TableHead> : null}
                <TableHead>{t("notice_authoring.receipts.first_seen")}</TableHead>
                <TableHead>{t("notice_authoring.receipts.popup_shown")}</TableHead>
                <TableHead>{t("notice_authoring.receipts.action")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.people ?? []).map((person, index) => (
                <TableRow key={`${person.name}-${index}`}>
                  <TableCell className="font-medium">{person.name || "—"}</TableCell>
                  {!clients ? <TableCell>{person.account ?? "—"}</TableCell> : null}
                  <TableCell className="whitespace-nowrap">{when(person.seen_at, language)}</TableCell>
                  <TableCell className="whitespace-nowrap">{when(person.popup_shown_at, language)}</TableCell>
                  <TableCell>
                    {person.acknowledged
                      ? t("notice_authoring.receipts.clicked_ack")
                      : person.dismissed
                        ? t("notice_authoring.receipts.dismissed")
                        : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      {!clients ? <p className="text-xs text-muted-foreground">{t("notice_authoring.receipts.note")}</p> : null}
      {ending ? <NoticeConfirmAction author={author} id={id} action="end" open={ending} onOpenChange={setEnding} /> : null}
    </div>
  );
}
