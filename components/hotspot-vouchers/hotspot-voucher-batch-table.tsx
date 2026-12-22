"use client";

import { FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import useApiQuery, { type ApiResponse, type PaginatedData } from "@/hooks/use-api-query";
import { usePermissions } from "@/context/app-provider";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import type { FieldConfig } from "@/components/form-builder/types";
import { HotspotVoucherBatchColumns } from "@/components/hotspot-vouchers/hotspot-voucher-batch-column";
import HotspotVoucherBatchForm from "@/components/hotspot-vouchers/hotspot-voucher-batch-form";
import type { HotspotVoucherBatchRow } from "@/components/hotspot-vouchers/hotspot-voucher-type";

type BatchList = ApiResponse<PaginatedData<HotspotVoucherBatchRow>>;

export const HotspotVoucherBatchFilterSchema = (): FieldConfig[] => [
    {
        type: "dropdown",
        name: "zone_id",
        placeholder: "hotspot.voucher.filter.zone",
        api: "/dropdown-hotspot-zones",
        valueMapping: { idKey: "id", labelKey: "name" },
        isClearable: true,
    },
];

/** The batches of printed cards: print them again, or send to the router what it missed. */
const HotspotVoucherBatchTable: FC = () => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const [filterValue, setFilter] = useState<string | null>(null);
    const params = useMemo(
        () => (filterValue ? Object.fromEntries(new URLSearchParams(filterValue)) : undefined),
        [filterValue]
    );

    const { data, isLoading, isFetching, setCurrentPage, error: listError } = useApiQuery<BatchList>({
        // Under the vouchers' key: making, cancelling or sending vouchers refreshes this list too.
        queryKey: ["hotspot-vouchers", "batches"],
        url: "hotspot-voucher-batches",
        params,
    });

    const pagination = data?.data?.pagination;
    const toolbar: DataTableToolbarConfig = {
        title: pagination?.total === undefined ? t("hotspot.voucher.batch.title") : `${t("hotspot.voucher.batch.title")} (${pagination.total})`,
        page: "hotspot_voucher_batches",
        features: {
            columns: true,
            filter: { filter: HotspotVoucherBatchFilterSchema() },
            add: hasPermission("hotspot-vouchers.create") ? HotspotVoucherBatchForm : undefined,
        },
    };

    return (
        <DataTable
            error={listError}
            data={data?.data?.data ?? []}
            setFilter={setFilter}
            columns={HotspotVoucherBatchColumns}
            toolbar={toolbar}
            pagination={pagination}
            setCurrentPage={setCurrentPage}
            isLoading={isLoading}
            isFetching={isFetching}
            queryKey="hotspot-vouchers"
        />
    );
};

export default HotspotVoucherBatchTable;
