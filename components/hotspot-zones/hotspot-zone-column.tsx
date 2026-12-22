"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Edit, Globe, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import MyBadge, { type MyBadgeType } from "@/components/my-badge";
import MyTooltip from "@/components/my-tooltip";
import HotspotZoneForm from "@/components/hotspot-zones/hotspot-zone-form";
import HotspotZoneLoginPageDialog from "@/components/hotspot-zones/hotspot-zone-login-page-dialog";
import type { HotspotZoneRow, HotspotZoneState } from "@/components/hotspot-zones/hotspot-zone-type";

const STATE_BADGE: Record<HotspotZoneState, MyBadgeType> = {
    running: "success",
    off: "closed",
    not_set_up: "warning",
};

const ZoneState: FC<{ zone: HotspotZoneRow }> = ({ zone }) => {
    const { t } = useTranslation();

    return (
        <div className="flex max-w-[260px] flex-col items-start gap-1">
            <MyBadge type={STATE_BADGE[zone.state]} variant="soft" size="sm">
                {t(`hotspot.zone.state.${zone.state}`)}
            </MyBadge>
            {zone.state === "not_set_up" && zone.setup_error && (
                <span className="text-xs text-muted-foreground">{zone.setup_error}</span>
            )}
            {zone.state !== "not_set_up" && zone.router_error && (
                <MyTooltip content={<span>{zone.router_error}</span>}>
                    <span className="theme-tone-warning whitespace-nowrap text-xs">{t("hotspot.zone.router_no_answer")}</span>
                </MyTooltip>
            )}
        </div>
    );
};

const ZoneOwner: FC<{ zone: HotspotZoneRow }> = ({ zone }) => {
    const { t } = useTranslation();

    return zone.reseller ? (
        <div className="flex flex-col">
            <span>{zone.reseller.name}</span>
            {zone.owner_has_access === false ? (
                <MyTooltip content="hotspot.zone.owner.no_access_tooltip">
                    <span className="theme-tone-warning whitespace-nowrap text-xs">{t("hotspot.zone.owner.no_access")}</span>
                </MyTooltip>
            ) : (
                <span className="text-xs text-muted-foreground">{t("hotspot.zone.owner.reseller")}</span>
            )}
        </div>
    ) : (
        <span>{t("hotspot.zone.owner.company")}</span>
    );
};

const ZoneActions: FC<{ zone: HotspotZoneRow }> = ({ zone }) => {
    const { hasPermission } = usePermissions();
    const canEdit = hasPermission("hotspot-zones.edit");
    const { mutate: setUp, isPending } = useApiMutation({
        url: `/hotspot-zones/${zone.id}/setup`,
        method: "POST",
        invalidateKeys: "hotspot-zones",
    });

    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "setup",
                    label: "hotspot.zone.setup.action",
                    icon: RefreshCw,
                    permitted: canEdit,
                    visible: zone.state === "not_set_up",
                    loading: isPending,
                    disabled: isPending,
                    onSelect: () => setUp(),
                },
                {
                    key: "login-page",
                    label: "hotspot.zone.login_page.action",
                    icon: Globe,
                    // The page works once the zone is on its router.
                    visible: zone.state !== "not_set_up",
                    dialog: (state) => <HotspotZoneLoginPageDialog zone={zone} {...state} />,
                },
                {
                    key: "edit",
                    label: "hotspot.zone.edit_title",
                    icon: Edit,
                    permitted: canEdit,
                    dialog: (state) => <HotspotZoneForm mode="edit" data={{ id: zone.id }} {...state} />,
                },
                deleteRowAction({
                    api_url: `/hotspot-zones/${zone.id}`,
                    keys: "hotspot-zones",
                    confirmMessage: "hotspot.zone.delete_confirmation",
                    buttonText: "common.confirm_delete",
                    permitted: hasPermission("hotspot-zones.delete"),
                }),
            ]}
        />
    );
};

export const HotspotZoneColumns: ColumnDef<HotspotZoneRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.zone.columns.zone" />,
        cell: ({ row }) => (
            <div className="flex flex-col whitespace-nowrap">
                <span className="font-medium">{row.original.name}</span>
                {row.original.wifi_name && (
                    <span className="text-xs text-muted-foreground">{row.original.wifi_name}</span>
                )}
            </div>
        ),
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "network",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.zone.columns.router" />,
        cell: ({ row }) => row.original.network?.name ?? "",
        enableSorting: false,
    },
    {
        accessorKey: "interface",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.zone.columns.interface" />,
        enableSorting: false,
    },
    {
        accessorKey: "address_range",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.zone.columns.address_range" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.address_range ?? ""}</span>,
        enableSorting: false,
    },
    {
        id: "owner",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.zone.columns.owner" />,
        cell: ({ row }) => <ZoneOwner zone={row.original} />,
        enableSorting: false,
    },
    {
        id: "state",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.zone.columns.status" />,
        cell: ({ row }) => <ZoneState zone={row.original} />,
        enableSorting: false,
    },
    {
        id: "actions",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} className="flex justify-end capitalize mr-3" title="common.actions" />
        ),
        cell: ({ row }) => <ZoneActions zone={row.original} />,
    },
];
