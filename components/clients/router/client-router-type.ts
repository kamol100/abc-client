/** A client's own router, as the ACS knows it (TR-069). The API: `GET /clients/{uuid}/router`. */
export interface ClientRouter {
    uuid: string;
    manufacturer: string | null;
    model: string | null;
    serial: string | null;
    software_version: string | null;
    pppoe_username: string | null;
    wan_mac: string | null;
    wan_ip: string | null;
    /** How the router got its client: found by the app (auto), picked by staff (manual). */
    client_binding: "auto" | "manual" | "none" | null;
    last_inform_at: string | null;
    /** Checked in lately: a request reaches it within minutes. */
    online: boolean;
}

export interface RouterWifi {
    network: number;
    ssid: string | null;
    enabled: boolean | null;
    /** Some router models take a new name but not a new password. */
    can_set_password: boolean;
}

export interface RouterDevice {
    name: string | null;
    ip: string | null;
    mac: string | null;
    active: boolean | null;
}

export type RouterActionStatus = "pending" | "applied" | "failed";

export interface RouterAction {
    uuid: string;
    action: "wifi" | "reboot";
    status: RouterActionStatus;
    /** What changed, never a password. */
    detail: { network?: number; ssid?: string; password_changed?: boolean } | null;
    error: string | null;
    by: string | null;
    created_at: string | null;
    applied_at: string | null;
}

export interface ClientRouterView {
    /** Router control is switched on for this installation. */
    enabled: boolean;
    router: ClientRouter | null;
    acs_reachable?: boolean;
    wifi?: RouterWifi[];
    devices?: RouterDevice[];
    actions?: RouterAction[];
}

/** Backend route names. */
export const CLIENT_ROUTER_PERMISSIONS = {
    setup: "client-routers.setup",
    view: "client-routers.view",
    wifi: "client-routers.wifi",
    reboot: "client-routers.reboot",
    bind: "client-routers.bind",
} as const;

export const CLIENT_ROUTER_QUERY_KEY = "client-router";

/** While a request waits for the router's next check-in, the screen asks again this often. */
export const ROUTER_PENDING_REFRESH_MS = 15_000;

export const routerName = (router: Pick<ClientRouter, "manufacturer" | "model">): string =>
    [router.manufacturer, router.model].filter(Boolean).join(" ");

export const hasPendingAction = (view?: ClientRouterView | null): boolean =>
    (view?.actions ?? []).some((action) => action.status === "pending");
