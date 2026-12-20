"use client";

import { FC } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ClientHistoryRow } from "./client-type";
import { cellIndex, formatKey } from "@/lib/helper/helper";
import MyTooltip from "@/components/my-tooltip";

function RecordDisplay({ record }: { record?: Record<string, unknown> | null }) {
    if (!record || Object.keys(record).length === 0) {
        return <span className="text-sm text-muted-foreground">—</span>;
    }
    return (
        <div className="space-y-0.5">
            {Object.entries(record).map(([key, value]) => (
                <p key={key} className="text-xs capitalize leading-snug">
                    <span className="font-semibold">{formatKey(key)}:</span>{" "}
                    {typeof value === "object"
                        ? JSON.stringify(value)
                        : String(value ?? "")}
                </p>
            ))}
        </div>
    );
}

interface Props {
    clientId: string;
    /** Details view: show this many rows; the rest of the page scrolls inside the table. */
    maxVisibleRows?: number;
    /** Details view: false holds the request back (the list is far down the page); it shows as loading. */
    enabled?: boolean;
}

const ClientHistory: FC<Props> = ({ clientId, maxVisibleRows, enabled = true }) => {
    const { t } = useTranslation();

    const { data, isLoading: queryLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<ClientHistoryRow>>({
            queryKey: ["client-history", clientId],
            url: `clients-history/${clientId}`,
            enabled,
        });
    // Held back: the same look as loading, so nothing changes size when the request starts.
    const isLoading = queryLoading || !enabled;


    const histories = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const columns: ColumnDef<ClientHistoryRow>[] = [
        {
            id: "sl",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.history.sl" />
            ),
            cell: ({ row }) => (
                <span className="font-bold text-sm">
                    {cellIndex(row.index, pagination)}
                </span>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "staff",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.history.staff" />
            ),
            cell: ({ row }) => (
                <span className="capitalize text-sm">
                    {row.original.staff ?? "—"}
                </span>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "old_data",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.history.old_data" />
            ),
            cell: ({ row }) => <RecordDisplay record={row.original.old_data} />,
            enableSorting: false,
        },
        {
            accessorKey: "new_data",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.history.new_data" />
            ),
            cell: ({ row }) => <RecordDisplay record={row.original.new_data} />,
            enableSorting: false,
        },
        {
            accessorKey: "description",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.history.description" />
            ),
            cell: ({ row }) => (
                <MyTooltip content={<p className="max-w-xs">{row.original.description}</p>}>
                    <span className="capitalize text-sm line-clamp-1 cursor-default">
                        {row.original.description ?? "—"}
                    </span>
                </MyTooltip>
            ),
            enableSorting: false,
        },
        {
            accessorKey: "created_at",
            header: ({ column }) => (
                <DataTableColumnHeader column={column} title="client.history.date" />
            ),
            cell: ({ row }) => (
                <span className="text-sm text-muted-foreground">
                    {row.original.created_at ?? "—"}
                </span>
            ),
            enableSorting: false,
        },
    ];

    const toolbarTitle = pagination?.total
        ? `${t("client.history.title")} (${pagination.total})`
        : t("client.history.title");

    return (
        <DataTable
            error={listError}
            maxVisibleRows={maxVisibleRows}
            data={histories}
            columns={columns}
            pagination={pagination}
            toolbar={false}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="client-history"
        />
    );
};

export default ClientHistory;
