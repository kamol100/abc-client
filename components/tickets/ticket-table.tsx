"use client";

import { FC, useMemo, useState } from "react";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { TicketColumns } from "./ticket-column";
import { TicketRow } from "./ticket-type";
import { useTranslation } from "react-i18next";
import TicketCreateDialog from "./ticket-form";
import TicketFilterSchema from "./ticket-filter-schema";

interface TicketTableProps {
    clientId?: string;
    filterValue?: string;
    tableToolBar?: boolean;
    /** Details view: show this many rows; the rest of the page scrolls inside the table. */
    maxVisibleRows?: number;
    /** Details view: false holds the request back (the list is far down the page); it shows as loading. */
    enabled?: boolean;
}

const TicketTable: FC<TicketTableProps> = ({ clientId, filterValue, tableToolBar = true, maxVisibleRows, enabled = true }) => {
    const { t } = useTranslation();
    const [filter, setFilter] = useState<string | null>(filterValue ?? null);

    const params = useMemo(() => {
        const queryParams: Record<string, string> = filter
            ? (Object.fromEntries(new URLSearchParams(filter)) as Record<string, string>)
            : {};

        if (clientId && !queryParams.client_id && !queryParams.client_uuid) {
            queryParams.client_id = clientId;
        }

        return Object.keys(queryParams).length > 0 ? queryParams : undefined;
    }, [clientId, filter]);

    const { data, isLoading: queryLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<TicketRow>>({
            queryKey: ["tickets"],
            url: "tickets",
            params,
            enabled,
        });
    // Held back: the same look as loading, so nothing changes size when the request starts.
    const isLoading = queryLoading || !enabled;
    const tickets = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const toolbarTitle = pagination?.total
        ? `${t("ticket.title_plural")} (${pagination.total})`
        : t("ticket.title_plural");

    const toolbarOptions = useMemo(() => ({ filter: TicketFilterSchema() }), []);

    const toolbar: DataTableToolbarConfig | false = tableToolBar ? {
        title: toolbarTitle,
        page: "tickets",
        features: {
            columns: true,
            filter: toolbarOptions,
            add: TicketCreateDialog,
        },
    } : false;

    return (
        <DataTable
            error={listError}
            maxVisibleRows={maxVisibleRows}
            data={tickets}
            setFilter={setFilter}
            columns={TicketColumns}
            toolbar={toolbar}
            rowActionsPage="tickets"
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="tickets"
        />
    );
};

export default TicketTable;
