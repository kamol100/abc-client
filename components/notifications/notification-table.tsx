"use client";

import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { MyButton } from "@/components/my-button";
import { getNotificationColumns } from "@/components/notifications/notification-column";
import type { NotificationRow } from "@/components/notifications/notification-catalog";
import {
    NotificationFilterSchema,
    notificationListParams,
} from "@/components/notifications/notification-filter-schema";
import useApiQuery, { type PaginatedApiResponse } from "@/hooks/use-api-query";
import { NOTIFICATIONS_QUERY_KEY, useNotificationActions } from "@/hooks/use-notifications";
import { CheckCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

export function NotificationTable() {
    const { t } = useTranslation();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(() => notificationListParams(filterValue), [filterValue]);
    const { markRead, markUnread, markAllRead, isMarking } = useNotificationActions();

    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<PaginatedApiResponse<NotificationRow>>({
        queryKey: [NOTIFICATIONS_QUERY_KEY, "list"],
        url: "notifications",
        params,
    });

    const rows = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const columns = useMemo(
        () => getNotificationColumns(() => pagination, { onMarkRead: markRead, onMarkUnread: markUnread }),
        [pagination, markRead, markUnread]
    );

    useEffect(() => {
        if (!filterValue?.includes("#")) {
            setCurrentPage(1);
        }
    }, [filterValue, setCurrentPage]);

    const toolbarOptions = useMemo(
        () => ({
            filter: NotificationFilterSchema(),
            watchFields: ["status", "category"],
        }),
        []
    );

    const toolbar: DataTableToolbarConfig = {
        title: pagination?.total
            ? `${t("notifications.title")} (${pagination.total})`
            : t("notifications.title"),
        page: "notifications",
        features: {
            columns: true,
            filter: toolbarOptions,
            // The add slot: always last, right after the filter button.
            add: (
                <MyButton
                    size="default"
                    onClick={() => markAllRead()}
                    disabled={isMarking}
                    aria-label={t("notifications.mark_all_read")}
                    className="px-2.5 sm:px-4"
                    data-testid="notification-mark-all"
                >
                    <CheckCheck aria-hidden />
                    {/* Icon only on mobile, so the toolbar row still fits. */}
                    <span className="hidden capitalize sm:inline">{t("notifications.mark_all_read")}</span>
                </MyButton>
            ),
        },
    };

    return (
        <DataTable
            error={listError}
            data={rows}
            setFilter={setFilter}
            columns={columns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading || isFetching}
            isFetching={isFetching}
            queryKey={NOTIFICATIONS_QUERY_KEY}
        />
    );
}

export default NotificationTable;
