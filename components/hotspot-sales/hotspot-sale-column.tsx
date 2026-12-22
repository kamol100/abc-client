"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { formatMoney } from "@/lib/helper/helper";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import MyBadge from "@/components/my-badge";
import { formatDateTime } from "@/components/monitoring/monitoring-format";
import type { HotspotSaleSummaryRow, HotspotSaleView } from "@/components/hotspot-sales/hotspot-sale-type";
import type { HotspotVoucherRow } from "@/components/hotspot-vouchers/hotspot-voucher-type";

/** A sale as the list shows it: a voucher with when it was sold and whether its money is in the books. */
export type HotspotSaleRow = HotspotVoucherRow & { sold_at?: string | null; booked?: boolean };

const Taka: FC<{ amount: number; muted?: boolean }> = ({ amount, muted }) => {
    const { t } = useTranslation();

    return (
        <span className={muted && amount === 0 ? "whitespace-nowrap tabular-nums text-muted-foreground" : "whitespace-nowrap tabular-nums"}>
            {t("hotspot.voucher.card.price", { price: formatMoney(amount) })}
        </span>
    );
};

/** The zone or package by its name; a day as a date. The owner under a reseller's zone. */
const SummaryLabel: FC<{ row: HotspotSaleSummaryRow; view: HotspotSaleView }> = ({ row, view }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col whitespace-nowrap">
            <span className="font-medium">{view === "day" ? formatDateTime(`${row.label}T00:00:00`).split(",")[0] : row.label}</span>
            {view === "zone" && (
                <span className="text-xs text-muted-foreground">{row.owner ?? t("hotspot.zone.owner.company")}</span>
            )}
        </div>
    );
};

const money = (id: keyof Pick<HotspotSaleSummaryRow, "hand" | "online" | "amount" | "company_income" | "owner_profit">): ColumnDef<HotspotSaleSummaryRow> => ({
    id,
    header: ({ column }) => <DataTableColumnHeader column={column} title={`hotspot.sale.columns.${id}`} />,
    cell: ({ row }) => <Taka amount={row.original[id]} muted />,
    enableSorting: false,
});

/** The columns of a summary; its first column is named after what the sales are added up by. */
export const hotspotSaleSummaryColumns = (view: Exclude<HotspotSaleView, "sales">): ColumnDef<HotspotSaleSummaryRow>[] => [
    {
        id: "label",
        header: ({ column }) => <DataTableColumnHeader column={column} title={`hotspot.sale.view.${view}`} />,
        cell: ({ row }) => <SummaryLabel row={row.original} view={view} />,
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "vouchers",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.sale.columns.vouchers" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.vouchers}</span>,
        enableSorting: false,
    },
    money("hand"),
    money("online"),
    money("amount"),
    money("company_income"),
    money("owner_profit"),
];

const SaleSoldBy: FC<{ sale: HotspotSaleRow }> = ({ sale }) => {
    const { t } = useTranslation();
    const how = sale.batch ? t("hotspot.voucher.channel.card_batch", { number: sale.batch.number }) : t(`hotspot.voucher.channel.${sale.channel}`);

    return (
        <div className="flex flex-col whitespace-nowrap">
            <span>{how}</span>
            {(sale.reseller || sale.phone) && <span className="text-xs text-muted-foreground">{sale.reseller?.name ?? sale.phone}</span>}
        </div>
    );
};

/** Where the money of a sale is: in the company's books, still with the card's holder, or paid from the owner's wallet. */
const SaleMoney: FC<{ sale: HotspotSaleRow }> = ({ sale }) => {
    const { t } = useTranslation();
    const state = sale.reseller ? "wallet" : sale.booked ? "booked" : "in_hand";

    return (
        <MyBadge type={state === "booked" ? "success" : state === "wallet" ? "info" : "warning"} variant="soft" size="sm">
            {t(`hotspot.sale.money.${state}`)}
        </MyBadge>
    );
};

export const HotspotSaleColumns: ColumnDef<HotspotSaleRow>[] = [
    {
        accessorKey: "code",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.code" />,
        cell: ({ row }) => <span className="whitespace-nowrap font-mono font-medium">{row.original.code}</span>,
        enableSorting: false,
        enableHiding: false,
    },
    {
        id: "sold_at",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.sale.columns.sold_at" />,
        cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{formatDateTime(row.original.sold_at)}</span>,
        enableSorting: false,
    },
    {
        id: "zone",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.zone" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{row.original.zone?.name ?? ""}</span>,
        enableSorting: false,
    },
    {
        id: "package",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.package" />,
        cell: ({ row }) => <span className="whitespace-nowrap">{row.original.package?.name ?? ""}</span>,
        enableSorting: false,
    },
    {
        id: "sold_by",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.voucher.columns.sold_by" />,
        cell: ({ row }) => <SaleSoldBy sale={row.original} />,
        enableSorting: false,
    },
    {
        id: "price",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.sale.columns.amount" />,
        cell: ({ row }) => <Taka amount={row.original.price} />,
        enableSorting: false,
    },
    {
        id: "money",
        header: ({ column }) => <DataTableColumnHeader column={column} title="hotspot.sale.columns.money" />,
        cell: ({ row }) => <SaleMoney sale={row.original} />,
        enableSorting: false,
    },
];
