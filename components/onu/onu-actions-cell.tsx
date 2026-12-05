"use client";

import { Row } from "@tanstack/react-table";
import { Link2, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import OnuBindDialog from "@/components/onu/onu-bind-dialog";
import OnuRebootDialog from "@/components/onu/onu-reboot-dialog";
import { onuLabel, type OnuRow } from "@/components/onu/onu-type";
import { RowActions, type RowAction } from "@/components/data-table/row-actions/row-actions";

type MenuOnu = Pick<
    OnuRow,
    "id" | "name" | "label" | "serial" | "mac" | "description" | "status" | "client" | "client_bound" | "client_binding"
> &
    Partial<Pick<OnuRow, "status_known">>;

/**
 * An ONU's actions: bind client (onus.edit) and reboot (onus.reboot, online ONUs only). A ⋯ menu or
 * icons (⚙ → Row actions on the ONU list); "—" without either permission. Dialogs mount only while open.
 * Also used outside a table (client view), where it is a ⋯ menu.
 */
export function OnuActionsMenu({ onu, rebootBlocked = false }: { onu: MenuOnu; rebootBlocked?: boolean }) {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    // An "online" from an old poll (OLT down / not polled) is not good enough to send a reboot.
    const statusUnknown = onu.status_known === false;
    const online = onu.status === "online" && !statusUnknown;
    // The OLT's Device IP changed: the API refuses reboots until a Test connection passes.
    const rebootNote = rebootBlocked
        ? t("onu.reboot.retest_short")
        : statusUnknown
            ? t("onu.reboot.unknown_short")
            : !online
                ? t("onu.reboot.offline_short")
                : null;

    const actions: RowAction[] = [
        {
            key: "bind",
            label: "onu.bind.button",
            icon: Link2,
            permitted: hasPermission("onus.edit"),
            dialog: (state) => <OnuBindDialog onu={onu} {...state} />,
        },
        {
            key: "reboot",
            label: "onu.reboot.button",
            icon: RotateCcw,
            danger: true,
            permitted: hasPermission("onus.reboot"),
            disabled: !online || rebootBlocked,
            hint: rebootNote ?? undefined,
            dialog: (state) => <OnuRebootDialog onu={onu} {...state} />,
        },
    ];

    return (
        <RowActions
            actions={actions}
            defaultStyle="dropdown"
            empty="—"
            menuLabel={t("onu.actions.menu", { name: onuLabel(onu) })}
        />
    );
}

export default function OnuActionsCell({ row, rebootBlocked }: { row: Row<OnuRow>; rebootBlocked?: boolean }) {
    return <OnuActionsMenu onu={row.original} rebootBlocked={rebootBlocked} />;
}
