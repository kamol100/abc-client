"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import { ClientInfoEmpty, ClientInfoRow } from "@/components/clients/client-info-card";
import {
    ClientRouterLinkDialog,
    ClientRouterUnlinkDialog,
} from "@/components/clients/router/client-router-link-dialog";
import ClientRouterRebootDialog from "@/components/clients/router/client-router-reboot-dialog";
import {
    CLIENT_ROUTER_PERMISSIONS,
    CLIENT_ROUTER_QUERY_KEY,
    hasPendingAction,
    ROUTER_PENDING_REFRESH_MS,
    routerActionText,
    routerName,
    type ClientRouterView,
    type RouterActionStatus,
} from "@/components/clients/router/client-router-type";
import ClientRouterWifiDialog from "@/components/clients/router/client-router-wifi-dialog";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import MyButton from "@/components/my-button";
import { MyDialog } from "@/components/my-dialog";
import TruncatedText from "@/components/truncated-text";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { type ApiResponse } from "@/hooks/use-api-query";
import { formatRelativeTime } from "@/lib/helper/helper";

interface Props {
    client: { name?: string | null };
    clientUuid: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

const STATUS_BADGE: Record<RouterActionStatus, MyBadgeType> = {
    pending: "warning",
    applied: "success",
    failed: "error",
};

/**
 * The body keeps one height while it loads, shows a router, or has none: the dialog never jumps.
 * It is the height of the router view, whose lists are fixed-height boxes: 696px with the details
 * in two columns (md and up), 840px with them in one. Measured in the browser; change both together.
 */
const BODY_CLASS = "flex min-h-[52.5rem] flex-col gap-4 md:min-h-[43.5rem]";

const text = (value?: string | null) =>
    typeof value === "string" && value.trim() !== "" ? <TruncatedText text={value} /> : <ClientInfoEmpty />;

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
    return (
        <section className="rounded-lg border">
            <div className="flex min-h-10 items-center justify-between gap-2 border-b px-3">
                <h3 className="truncate text-sm font-semibold">{title}</h3>
                {action}
            </div>
            <div className="px-3 py-1">{children}</div>
        </section>
    );
}

function RouterSkeleton() {
    return (
        <div className={BODY_CLASS} aria-busy="true" data-testid="client-router-loading">
            <Skeleton className="h-[13.5rem] w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
        </div>
    );
}

/**
 * The client's own router (TR-069): what it is, its Wi-Fi and connected devices, and the requests
 * staff may send it. Opened from the client view; every part follows the user's permissions.
 */
export default function ClientRouterDialog({ client, clientUuid, open, onOpenChange }: Props) {
    const { t, i18n } = useTranslation();
    const { hasPermission } = usePermissions();
    const can = {
        wifi: hasPermission(CLIENT_ROUTER_PERMISSIONS.wifi),
        reboot: hasPermission(CLIENT_ROUTER_PERMISSIONS.reboot),
        bind: hasPermission(CLIENT_ROUTER_PERMISSIONS.bind),
    };

    const { data, isLoading, isError } = useApiQuery<ApiResponse<ClientRouterView>>({
        queryKey: [CLIENT_ROUTER_QUERY_KEY, clientUuid],
        url: `clients/${encodeURIComponent(clientUuid)}/router`,
        pagination: false,
        enabled: open && clientUuid !== "",
        // A request that waits for the router's check-in: look again until it is applied or refused.
        refetchInterval: (query) => (hasPendingAction(query.state.data?.data) ? ROUTER_PENDING_REFRESH_MS : false),
    });
    const view = data?.data;
    const router = view?.router ?? null;

    const refresh = useApiMutation({
        url: `/clients/${encodeURIComponent(clientUuid)}/router/refresh`,
        method: "POST",
        invalidateKeys: CLIENT_ROUTER_QUERY_KEY,
        successMessage: "client.router.refresh.sent",
    });

    const wifi = view?.wifi ?? [];
    const devices = view?.devices ?? [];
    const requests = view?.actions ?? [];

    return (
        <MyDialog
            size="xl"
            title="client.router.title"
            titleValues={{ name: client.name ?? "" }}
            open={open}
            onOpenChange={onOpenChange}
        >
            {isLoading ? (
                <RouterSkeleton />
            ) : isError || !view ? (
                <div className={BODY_CLASS}>
                    <p className="m-auto text-center text-sm text-muted-foreground">{t("client.router.load_failed")}</p>
                </div>
            ) : !router ? (
                <div className={BODY_CLASS} data-testid="client-router-empty">
                    <div className="m-auto flex max-w-md flex-col items-center gap-3 text-center">
                        <p className="text-sm font-medium">
                            {t(view.enabled ? "client.router.none.title" : "client.router.off.title")}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {t(view.enabled ? "client.router.none.help" : "client.router.off.help")}
                        </p>
                        {view.enabled && can.bind && <ClientRouterLinkDialog clientUuid={clientUuid} />}
                    </div>
                </div>
            ) : (
                <div className={BODY_CLASS} data-testid="client-router">
                    <Section
                        title={routerName(router) || t("client.router.unknown_model")}
                        action={
                            <MyBadge type={router.online ? "success" : "error"} variant="soft" size="sm" icon={false}>
                                {t(router.online ? "client.router.online" : "client.router.offline")}
                            </MyBadge>
                        }
                    >
                        <dl className="m-0 grid grid-cols-1 gap-x-6 md:grid-cols-2">
                            <ClientInfoRow label={t("client.router.serial")}>{text(router.serial)}</ClientInfoRow>
                            <ClientInfoRow label={t("client.router.firmware")}>
                                {text(router.software_version)}
                            </ClientInfoRow>
                            <ClientInfoRow label={t("client.router.pppoe")}>
                                {text(router.pppoe_username)}
                            </ClientInfoRow>
                            <ClientInfoRow label={t("client.router.wan_ip")}>{text(router.wan_ip)}</ClientInfoRow>
                            <ClientInfoRow label={t("client.router.wan_mac")}>{text(router.wan_mac)}</ClientInfoRow>
                            <ClientInfoRow label={t("client.router.last_seen")}>
                                {router.last_inform_at ? (
                                    formatRelativeTime(router.last_inform_at, i18n.language)
                                ) : (
                                    <ClientInfoEmpty />
                                )}
                            </ClientInfoRow>
                        </dl>
                    </Section>

                    <div className="flex flex-col gap-1">
                        {/* One row of buttons, the same height with any mix of permissions. */}
                        <div className="flex min-h-9 flex-wrap items-center gap-2" data-testid="client-router-actions">
                            {can.wifi && (
                                <ClientRouterWifiDialog
                                    url={`/clients/${encodeURIComponent(clientUuid)}/router/wifi`}
                                    invalidateKey={[CLIENT_ROUTER_QUERY_KEY, clientUuid]}
                                    networks={wifi}
                                    disabled={!view.enabled}
                                />
                            )}
                            {can.reboot && (
                                <ClientRouterRebootDialog
                                    url={`/clients/${encodeURIComponent(clientUuid)}/router/reboot`}
                                    invalidateKey={CLIENT_ROUTER_QUERY_KEY}
                                    disabled={!view.enabled}
                                />
                            )}
                            <MyButton
                                action="edit"
                                icon={false}
                                variant="outline"
                                size="sm"
                                disabled={!view.enabled || refresh.isPending}
                                onClick={() => refresh.mutate()}
                            >
                                <RefreshCw className="h-4 w-4" />
                                <span>{t("client.router.refresh.button")}</span>
                            </MyButton>
                            {can.bind && (
                                <span className="ml-auto">
                                    <ClientRouterUnlinkDialog clientUuid={clientUuid} />
                                </span>
                            )}
                        </div>
                        {/* Always one line, so the lists below stay where they are when the note appears. */}
                        <p className="min-h-5 text-xs text-muted-foreground" role="status">
                            {!view.enabled
                                ? t("client.router.off.help")
                                : view.acs_reachable === false
                                  ? t("client.router.acs_unreachable")
                                  : !router.online
                                    ? t("client.router.offline_help")
                                    : ""}
                        </p>
                    </div>

                    <Section title={t("client.router.wifi.section")}>
                        {/* Room for two networks (2.4 and 5 GHz); more scroll inside the box. */}
                        <ul className="m-0 flex h-[4.5rem] list-none flex-col overflow-y-auto p-0">
                            {wifi.length === 0 ? (
                                <li className="py-2 text-sm text-muted-foreground">{t("client.router.wifi.none")}</li>
                            ) : (
                                wifi.map((network) => (
                                    <li
                                        key={network.network}
                                        className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b text-sm last:border-b-0"
                                    >
                                        <span className="min-w-0 font-medium">{text(network.ssid)}</span>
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

                    <Section
                        title={t("client.router.devices.section", {
                            count: devices.length,
                        })}
                    >
                        <ul className="m-0 flex h-24 list-none flex-col overflow-y-auto p-0">
                            {devices.length === 0 ? (
                                <li className="py-2 text-sm text-muted-foreground">
                                    {t("client.router.devices.none")}
                                </li>
                            ) : (
                                devices.map((device, index) => (
                                    <li
                                        key={`${device.mac ?? ""}-${index}`}
                                        className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b text-sm last:border-b-0"
                                    >
                                        <span className="min-w-0 font-medium">{text(device.name ?? device.mac)}</span>
                                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                            {device.ip ?? ""}
                                        </span>
                                    </li>
                                ))
                            )}
                        </ul>
                    </Section>

                    <Section title={t("client.router.requests.section")}>
                        <ul
                            className="m-0 flex h-24 list-none flex-col overflow-y-auto p-0"
                            data-testid="client-router-requests"
                        >
                            {requests.length === 0 ? (
                                <li className="py-2 text-sm text-muted-foreground">
                                    {t("client.router.requests.none")}
                                </li>
                            ) : (
                                requests.map((request) => (
                                    <li
                                        key={request.uuid}
                                        className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b text-sm last:border-b-0"
                                    >
                                        <span className="min-w-0">
                                            <TruncatedText text={routerActionText(request, t)} />
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {[
                                                    request.by_client
                                                        ? t("client.router.requests.by_client", {
                                                              name: request.by ?? "",
                                                          }).trim()
                                                        : request.by,
                                                    request.created_at
                                                        ? formatRelativeTime(request.created_at, i18n.language)
                                                        : null,
                                                    request.error,
                                                ]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </span>
                                        </span>
                                        <MyBadge
                                            type={STATUS_BADGE[request.status]}
                                            variant="soft"
                                            size="sm"
                                            icon={false}
                                        >
                                            {t(`client.router.status.${request.status}`)}
                                        </MyBadge>
                                    </li>
                                ))
                            )}
                        </ul>
                    </Section>
                </div>
            )}
        </MyDialog>
    );
}
