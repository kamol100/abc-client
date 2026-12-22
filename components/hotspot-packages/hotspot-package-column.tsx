"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Edit } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/context/app-provider";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { RowActions } from "@/components/data-table/row-actions/row-actions";
import { deleteRowAction } from "@/components/data-table/row-actions/delete-row-action";
import DisplayCount from "@/components/display-count";
import MyBadge from "@/components/my-badge";
import HotspotPackageForm from "@/components/hotspot-packages/hotspot-package-form";
import type { HotspotPackageRow } from "@/components/hotspot-packages/hotspot-package-type";

const PackageSpeed: FC<{ row: HotspotPackageRow }> = ({ row }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col whitespace-nowrap tabular-nums">
            <span>{t("hotspot.package.speed.mbps", { speed: row.download_mbps })}</span>
            <span className="text-xs text-muted-foreground">{t("hotspot.package.speed.upload", { speed: row.upload_mbps })}</span>
        </div>
    );
};

const PackageValidity: FC<{ row: HotspotPackageRow }> = ({ row }) => {
    const { t } = useTranslation();

    return <span className="whitespace-nowrap tabular-nums">{t(`hotspot.package.validity.${row.validity_unit}`, { count: row.validity_value })}</span>;
};

const PackageData: FC<{ row: HotspotPackageRow }> = ({ row }) => {
    const { t } = useTranslation();

    return row.data_limit_gb == null ? (
        <span className="whitespace-nowrap text-muted-foreground">{t("hotspot.package.data_limit.none")}</span>
    ) : (
        <span className="whitespace-nowrap tabular-nums">{t("hotspot.package.data_limit.gb", { amount: row.data_limit_gb })}</span>
    );
};

/** Where the package is sold: everywhere, one zone by name, or how many zones (their names on hover). */
const PackageZones: FC<{ row: HotspotPackageRow }> = ({ row }) => {
    const { t } = useTranslation();
    const zones = row.zones ?? [];

    if (row.all_zones) return <span>{t("hotspot.package.zones.all")}</span>;
    if (zones.length === 0) {
        return (
            <MyBadge type="warning" variant="soft" size="sm">
                {t("hotspot.package.zones.none")}
            </MyBadge>
        );
    }
    if (zones.length === 1) return <span>{zones[0].name}</span>;

    return <span title={zones.map((zone) => zone.name).join(", ")}>{t("hotspot.package.zones.count", { count: zones.length })}</span>;
};

const PackageStatus: FC<{ row: HotspotPackageRow }> = ({ row }) => {
    const { t } = useTranslation();

    return (
        <MyBadge type={row.status ? "success" : "closed"} variant="soft" size="sm">
            {t(row.status ? "hotspot.package.state.on_sale" : "hotspot.package.state.off")}
        </MyBadge>
    );
};

const PackageActions: FC<{ row: HotspotPackageRow }> = ({ row }) => {
    const { hasPermission } = usePermissions();

    return (
        <RowActions
            defaultStyle="icons"
            className="mr-3"
            actions={[
                {
                    key: "edit",
                    label: "hotspot.package.edit_title",
                    icon: Edit,
                    permitted: hasPermission("hotspot-packages.edit"),
                    dialog: (state) => <HotspotPackageForm mode="edit" data={{ id: row.id }} {...state} />,
                },
                deleteRowAction({
                    api_url: `/hotspot-packages/${row.id}`,
                    keys: "hotspot-packages",
                    confirmMessage: "hotspot.package.delete_confirmation",
                    buttonText: "common.confirm_delete",
                    permitted: hasPermission("hotspot-packages.delete"),
                }),
            ]}
        />
    );
};

export const HotspotPackageColumns: ColumnDef<HotspotPackageRow>[] = [
    {
        accessorKey: "name",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.package" />,
        cell: ({ row }) => <span className="whitespace-nowrap font-medium">{row.original.name}</span>,
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "speed",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.speed" />,
        cell: ({ row }) => <PackageSpeed row={row.original} />,
        enableSorting: false,
    },
    {
        id: "validity",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.validity" />,
        cell: ({ row }) => <PackageValidity row={row.original} />,
        enableSorting: false,
    },
    {
        id: "data",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.data" />,
        cell: ({ row }) => <PackageData row={row.original} />,
        enableSorting: false,
    },
    {
        accessorKey: "devices",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.devices" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.devices}</span>,
        enableSorting: false,
    },
    {
        accessorKey: "price",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.price" />,
        cell: ({ row }) => <DisplayCount amount={row.original.price} formatCurrency />,
        enableSorting: false,
    },
    {
        accessorKey: "reseller_price",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.reseller_price" />,
        cell: ({ row }) => <DisplayCount amount={row.original.reseller_price} formatCurrency />,
        enableSorting: false,
    },
    {
        id: "zones",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.zones" />,
        cell: ({ row }) => <PackageZones row={row.original} />,
        enableSorting: false,
    },
    {
        id: "status",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.package.columns.status" />,
        cell: ({ row }) => <PackageStatus row={row.original} />,
        enableSorting: false,
    },
    {
        id: "actions",
        header: ({ column }) => (
            <DataTableColumnHeader column={column} className="flex justify-end capitalize mr-3" title="common.actions" />
        ),
        cell: ({ row }) => <PackageActions row={row.original} />,
    },
];
