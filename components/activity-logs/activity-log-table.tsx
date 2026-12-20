"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { useProfile, useSetting } from "@/context/app-provider";
import { getActivityLogColumns } from "./activity-log-column";
import ActivityLogFilterSchema, { ACTIVITY_LOG_WATCH_FIELDS } from "@/components/activity-logs/activity-log-filter-schema";
import type { ActivityLogRow } from "./activity-log-type";
import { useTranslation } from "react-i18next";

const ActivityLogTable: FC = () => {
    const { t } = useTranslation();
    const [filterValue, setFilter] = useState<string | null>(null);
    const roles = useSetting("roles") ?? [];
    const isSuperAdmin = Array.isArray(roles) && roles.includes("Super Admin");
    const { profile } = useProfile();
    const isResellerStaff = Boolean(profile?.reseller);

    const params = useMemo(
        () =>
            filterValue
                ? Object.fromEntries(new URLSearchParams(filterValue))
                : undefined,
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<ActivityLogRow>>({
            queryKey: ["activities"],
            url: "activity-logs",
            params,
        });

    const activities = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;

    const columns = useMemo(
        () => getActivityLogColumns(() => pagination),
        [pagination]
    );

    const initialColumnVisibility = useMemo(
        () => ({
            company: !isSuperAdmin,
            reseller: !isSuperAdmin,
        }),
        [isSuperAdmin]
    );

    useEffect(() => {
        if (!filterValue?.includes("#")) {
            setCurrentPage(1);
        }
    }, [filterValue, setCurrentPage]);

    const toolbarTitle = pagination?.total
        ? `${t("activity_log.title_plural")} (${pagination.total})`
        : t("activity_log.title_plural");

    const toolbarOptions = useMemo(
        () => ({
            filter: ActivityLogFilterSchema(!isResellerStaff),
            watchFields: ACTIVITY_LOG_WATCH_FIELDS,
        }),
        [isResellerStaff]
    );

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        page: "activity_logs",
        features: {
            columns: true,
            filter: toolbarOptions,
        },
    };

    return (
        <DataTable
            error={listError}
            data={activities}
            setFilter={setFilter}
            columns={columns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading || isFetching}
            isFetching={isFetching}
            queryKey="activities"
            initialColumnVisibility={initialColumnVisibility}
        />
    );
};

export default ActivityLogTable;
