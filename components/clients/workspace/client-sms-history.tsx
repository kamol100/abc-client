"use client";

import { FC, useMemo } from "react";
import { DataTable } from "@/components/data-table/data-table";
import { getCommunicationLogColumns } from "@/components/communication-logs/communication-log-column";
import type { CommunicationLogRow } from "@/components/communication-logs/communication-log-type";
import useApiQuery, { type PaginatedApiResponse } from "@/hooks/use-api-query";

/** Messages sent to one client (SMS, voice, email), newest first, for the client details page. */
const ClientSmsHistory: FC<{
    clientUuid: string;
    /** Show this many rows; the rest scroll inside the table. */
    maxVisibleRows?: number;
    /** False holds the request back (the list is not on screen yet); it shows as loading. */
    enabled?: boolean;
}> = ({ clientUuid, maxVisibleRows, enabled = true }) => {
    const params = useMemo(() => ({ client_uuid: clientUuid }), [clientUuid]);

    // Same key root as the communication log page, so deleting a row there or here refreshes both.
    const {
        data,
        isLoading: queryLoading,
        isFetching,
        setCurrentPage, error: listError
    } = useApiQuery<PaginatedApiResponse<CommunicationLogRow>>({
        queryKey: ["communicationLogs", "client", clientUuid],
        url: "communication-logs",
        params,
        enabled,
    });
    const isLoading = queryLoading || !enabled;
    const pagination = data?.data?.pagination;
    const columns = useMemo(() => getCommunicationLogColumns(() => pagination), [pagination]);

    return (
        <DataTable
            error={listError}
            maxVisibleRows={maxVisibleRows}
            data={data?.data?.data ?? []}
            columns={columns}
            toolbar={false}
            rowActionsPage="communication_logs"
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="client-sms-history"
        />
    );
};

export default ClientSmsHistory;
