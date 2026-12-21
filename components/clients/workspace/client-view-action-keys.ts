import { useCanLockClients } from "@/components/clients/client-lock-permission";
import { CLIENT_ROUTER_PERMISSIONS } from "@/components/clients/router/client-router-type";
import { CLIENT_LINK_PERMISSION } from "@/components/clients/linked/client-linked-type";
import { usePermissions, useProfile } from "@/context/app-provider";

/** The four a support call needs most. With labelled buttons they carry a short name. */
export const CLIENT_VIEW_MAIN_ACTIONS = ["pay", "invoice", "ticket", "sms"] as const;
/** Icon buttons: in the row after the main ones. Labelled buttons: in the "more" menu. */
export const CLIENT_VIEW_OTHER_ACTIONS = [
    "pay_link",
    "edit",
    "package",
    "reset",
    "wallet",
    "product",
    "lock",
    "map",
    "onu",
    "router",
    "link",
    "switch",
    "delete",
] as const;

export type ClientViewMainAction = (typeof CLIENT_VIEW_MAIN_ACTIONS)[number];
export type ClientViewOtherAction = (typeof CLIENT_VIEW_OTHER_ACTIONS)[number];
export type ClientViewAction = ClientViewMainAction | ClientViewOtherAction;

/** The header also has the two device buttons (ping, open device) of `ClientIpPingButton`. */
export const CLIENT_VIEW_DEVICE_BUTTONS = 2;

/**
 * Which actions of the client view the signed-in user may take, in the order they are shown.
 * The one place that decides it: the view builds its buttons from it and the loading skeleton counts them.
 */
export function useClientViewActionKeys(): {
    allowed: Record<ClientViewAction, boolean>;
    main: ClientViewMainAction[];
    others: ClientViewOtherAction[];
} {
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const canLock = useCanLockClients();

    const allowed: Record<ClientViewAction, boolean> = {
        pay: hasPermission("invoices.pay"),
        invoice: hasPermission("invoices.create"),
        ticket: hasPermission("tickets.create"),
        sms: hasPermission("sms-send.access"),
        // The client's payment link to copy and send by any messenger (off while nothing is due).
        pay_link: hasPermission("clients.payment-link"),
        edit: hasPermission("clients.edit"),
        package: hasPermission("clients.change.package"),
        reset: hasPermission("clients.reset.session"),
        wallet: hasPermission("clients.advanced-payment") || hasPermission("clients.wallet-recharge"),
        product: hasPermission("products-out.create"),
        lock: canLock,
        map: hasPermission("clients.map.add"),
        // Bind an ONU to the client: the ONU page's permission.
        onu: hasPermission("clients.onu-bind"),
        // The client's own router (TR-069): Wi-Fi name and password, reboot.
        router: hasPermission(CLIENT_ROUTER_PERMISSIONS.view),
        // Link the client to another connection of the same customer: allowed with clients.create.
        link: hasPermission(CLIENT_LINK_PERMISSION),
        switch: hasPermission("clients.switch.reseller") && !profile?.reseller,
        delete: hasPermission("clients.delete"),
    };

    return {
        allowed,
        main: CLIENT_VIEW_MAIN_ACTIONS.filter((key) => allowed[key]),
        others: CLIENT_VIEW_OTHER_ACTIONS.filter((key) => allowed[key]),
    };
}
