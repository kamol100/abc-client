"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/components/card";
import ClientRouterRebootDialog from "@/components/clients/router/client-router-reboot-dialog";
import {
  hasPendingAction,
  MY_ROUTER_QUERY_KEY,
  ROUTER_PENDING_REFRESH_MS,
  routerActionText,
  routerName,
  type MyRouterView,
  type RouterActionStatus,
} from "@/components/clients/router/client-router-type";
import ClientRouterWifiDialog from "@/components/clients/router/client-router-wifi-dialog";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import TruncatedText from "@/components/truncated-text";
import { Skeleton } from "@/components/ui/skeleton";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { formatRelativeTime } from "@/lib/helper/helper";

const STATUS_BADGE: Record<RouterActionStatus, MyBadgeType> = {
  pending: "warning",
  applied: "success",
  failed: "error",
};

/**
 * Every state of the page (loading, a router, nothing to show) has this height, and the lists are
 * fixed-height boxes that scroll inside, so nothing below or above moves while it loads or updates.
 * It is the height of the four cards and their gaps: 860px at phone width, where the two note lines
 * have room for two rows of text, and 828px from `sm` up. Measured in the browser; change the
 * skeleton with it. `shrink-0`: the page is a flex column and would squeeze it otherwise.
 */
const BODY_CLASS = "flex min-h-[53.75rem] shrink-0 flex-col gap-4 sm:min-h-[51.75rem]";

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className="shrink-0">
      <div className="flex min-h-11 items-center justify-between gap-2 border-b px-4">
        <h2 className="truncate text-sm font-semibold">{title}</h2>
        {action}
      </div>
      <div className="px-4 py-1">{children}</div>
    </Card>
  );
}

function MyRouterSkeleton() {
  return (
    <div className={BODY_CLASS} aria-busy="true" data-testid="my-router-loading">
      <Skeleton className="h-[11.125rem] w-full shrink-0 rounded-lg sm:h-[9.125rem]" />
      <Skeleton className="h-[7.875rem] w-full shrink-0 rounded-lg" />
      <Skeleton className="h-[14.625rem] w-full shrink-0 rounded-lg" />
      <Skeleton className="h-[17.125rem] w-full shrink-0 rounded-lg" />
    </div>
  );
}

function Message({ title, help }: { title: string; help?: string }) {
  return (
    <Card className={BODY_CLASS} data-testid="my-router-message">
      <div className="m-auto flex max-w-md flex-col items-center gap-2 p-4 text-center">
        <p className="text-sm font-medium">{title}</p>
        {help ? <p className="text-sm text-muted-foreground">{help}</p> : null}
      </div>
    </Card>
  );
}

/**
 * The client portal's "My router": the signed-in client's own router (TR-069), its Wi-Fi name and
 * password, and a reboot. Shown in the menu only while the client's ISP offers it; the API decides.
 */
export default function ClientMyRouter() {
  const { t, i18n } = useTranslation();

  const { data, isLoading, isError } = useApiQuery<ApiResponse<MyRouterView>>({
    queryKey: [MY_ROUTER_QUERY_KEY],
    url: "client-router",
    pagination: false,
    // A request that waits for the router's check-in: look again until it is applied or refused.
    refetchInterval: (query) => (hasPendingAction(query.state.data?.data) ? ROUTER_PENDING_REFRESH_MS : false),
  });
  const view = data?.data;
  const router = view?.router;
  const wifi = view?.wifi ?? [];
  const devices = view?.devices ?? [];
  const requests = view?.actions ?? [];
  const limits = view?.limits;

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-foreground">{t("client_router.title")}</h1>

      {isLoading ? (
        <MyRouterSkeleton />
      ) : isError || !view ? (
        <Message title={t("client.router.load_failed")} />
      ) : !view.available || !router ? (
        <Message title={t("client_router.unavailable.title")} help={t("client_router.unavailable.help")} />
      ) : (
        <div className={BODY_CLASS} data-testid="my-router">
          <Section
            title={routerName(router) || t("client.router.unknown_model")}
            action={
              <MyBadge type={router.online ? "success" : "error"} variant="soft" size="sm" icon={false}>
                {t(router.online ? "client.router.online" : "client.router.offline")}
              </MyBadge>
            }
          >
            <div className="flex flex-col gap-1 py-2">
              <div className="flex min-h-9 flex-wrap items-center gap-2" data-testid="my-router-actions">
                <ClientRouterWifiDialog
                  url="/client-router/wifi"
                  invalidateKey={[MY_ROUTER_QUERY_KEY]}
                  networks={wifi}
                  disabled={(limits?.wifi.left ?? 0) < 1}
                  description="client_router.wifi_help"
                />
                <ClientRouterRebootDialog
                  url="/client-router/reboot"
                  invalidateKey={MY_ROUTER_QUERY_KEY}
                  disabled={(limits?.reboot.left ?? 0) < 1}
                  confirmText="client_router.reboot_confirm"
                />
              </div>
              {/* Always there, with room for the longest text at phone width, so the cards below stay where they are. */}
              <p className="min-h-8 text-xs text-muted-foreground sm:min-h-4" data-testid="my-router-limits">
                {limits
                  ? t("client_router.left_today", {
                      wifi: limits.wifi.left,
                      reboot: limits.reboot.left,
                      max: limits.wifi.max,
                    })
                  : ""}
              </p>
              <p className="min-h-8 text-xs text-muted-foreground sm:min-h-4" role="status">
                {view.acs_reachable === false
                  ? t("client_router.unreachable")
                  : !router.online
                    ? t("client_router.offline_help")
                    : router.last_inform_at
                      ? t("client_router.last_seen", {
                          time: formatRelativeTime(router.last_inform_at, i18n.language),
                        })
                      : ""}
              </p>
            </div>
          </Section>

          <Section title={t("client.router.wifi.section")}>
            {/* Room for two networks (2.4 and 5 GHz); more scroll inside the box. */}
            <ul className="m-0 flex h-[4.5rem] list-none flex-col overflow-y-auto p-0">
              {wifi.length === 0 ? (
                <li className="py-2 text-sm text-muted-foreground">{t("client_router.wifi_none")}</li>
              ) : (
                wifi.map((network) => (
                  <li
                    key={network.network}
                    className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b text-sm last:border-b-0"
                  >
                    <span className="min-w-0 font-medium">
                      <TruncatedText text={network.ssid ?? String(network.network)} />
                    </span>
                    {network.enabled === false && (
                      <MyBadge type="closed" variant="soft" size="sm" icon={false}>
                        {t("client.router.wifi.off")}
                      </MyBadge>
                    )}
                  </li>
                ))
              )}
            </ul>
          </Section>

          <Section title={t("client.router.devices.section", { count: devices.length })}>
            {/* Five rows; more scroll inside the box. */}
            <ul className="m-0 flex h-[11.25rem] list-none flex-col overflow-y-auto p-0">
              {devices.length === 0 ? (
                <li className="py-2 text-sm text-muted-foreground">{t("client.router.devices.none")}</li>
              ) : (
                devices.map((device, index) => (
                  <li
                    key={`${device.mac ?? ""}-${index}`}
                    className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b text-sm last:border-b-0"
                  >
                    <span className="min-w-0 font-medium">
                      <TruncatedText text={device.name ?? device.mac ?? "—"} />
                    </span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">{device.ip ?? ""}</span>
                  </li>
                ))
              )}
            </ul>
          </Section>

          <Section title={t("client.router.requests.section")}>
            {/* The API sends the last five requests: all of them fit. */}
            <ul className="m-0 flex h-[13.75rem] list-none flex-col overflow-y-auto p-0" data-testid="my-router-requests">
              {requests.length === 0 ? (
                <li className="py-2 text-sm text-muted-foreground">{t("client.router.requests.none")}</li>
              ) : (
                requests.map((request) => (
                  <li
                    key={request.uuid}
                    className="flex h-11 shrink-0 items-center justify-between gap-3 border-b text-sm last:border-b-0"
                  >
                    <span className="min-w-0">
                      <TruncatedText text={routerActionText(request, t)} />
                      <span className="block truncate text-xs text-muted-foreground">
                        {[
                          request.created_at ? formatRelativeTime(request.created_at, i18n.language) : null,
                          request.status === "failed" ? request.error : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <MyBadge type={STATUS_BADGE[request.status]} variant="soft" size="sm" icon={false}>
                      {t(`client.router.status.${request.status}`)}
                    </MyBadge>
                  </li>
                ))
              )}
            </ul>
          </Section>
        </div>
      )}
    </div>
  );
}
