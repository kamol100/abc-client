"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import useApiQuery, { PaginatedApiResponse } from "@/hooks/use-api-query";
import { DataTable } from "@/components/data-table/data-table";
import type { DataTableToolbarConfig } from "@/components/data-table/toolbar/toolbar-config";
import { useSidebar } from "@/components/ui/sidebar";
import { usePermissions } from "@/context/app-provider";
import MyButton from "@/components/my-button";
import { useClientColumns } from "@/components/clients/client-column";
import ClientFilterSchema from "@/components/clients/client-filter-schema";
import ResellerClientFilterSchema from "@/components/clients/reseller-client-filter-schema";
import { useCanLockClients } from "@/components/clients/client-lock-permission";
import { useHasManyNetworks } from "@/components/clients/use-has-many-networks";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import MissingInvoiceButton from "@/components/invoices/missing-invoice-button";
import BulkRechargeButton, { useCanBulkRecharge } from "@/components/clients/bulk-recharge/bulk-recharge-button";
import { ClientOnlineStatusProvider } from "@/components/clients/client-online-status-cell";
import dynamic from "next/dynamic";
import type { ClientActivityFilter } from "@/components/clients/client-count";

const ClientCount = dynamic(() => import("@/components/clients/client-count"), { ssr: false });

// Online/offline are live router states on the API; disabled is an inactive client.
const ACTIVITY_PARAMS: Record<ClientActivityFilter, Record<string, string>> = {
    online: { connection: "online" },
    offline: { connection: "offline" },
    disabled: { status: "0" },
};

const NEW_CLIENTS_THIS_MONTH = "this_month";

type ClientTableProps = {
    createdAt?: string;
    variant?: "default" | "reseller-clients";
};

function createdAtFromLocation(): string {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("created_at") || "";
}

const ClientTable: FC<ClientTableProps> = ({ createdAt, variant = "default" }) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const router = useRouter();
    const [createdAtFromBrowser, setCreatedAtFromBrowser] = useState<string | null>(null);
    const activeCreatedAt = createdAtFromBrowser === null ? createdAt : createdAtFromBrowser || undefined;
    const filterReady = createdAt !== undefined || createdAtFromBrowser !== null;
    const { isMobile } = useSidebar();
    const columns = useClientColumns();
    const isResellerReport = variant === "reseller-clients";
    const showNetwork = useHasManyNetworks();
    // Only Admins see locked clients, so only they get the "Locked" quick filter.
    const showLocked = useCanLockClients();
    const canListClients = isResellerReport || hasPermission("clients.access");
    const canCreateClient = !isResellerReport && hasPermission("clients.create");
    // Company staff bill the company's own clients, reseller staff their reseller's clients.
    // Not on the company's view of one reseller's clients: the API lists the caller's clients only.
    const canCreateMissingInvoices = !isResellerReport && hasPermission("invoices.missing.create");
    // A reseller's staff recharge several of their clients at once.
    const canBulkRecharge = useCanBulkRecharge() && !isResellerReport;
    const showNewClientsThisMonth = activeCreatedAt === NEW_CLIENTS_THIS_MONTH;

    useEffect(() => {
        const readCreatedAt = () => setCreatedAtFromBrowser(createdAtFromLocation());
        readCreatedAt();
        window.addEventListener("popstate", readCreatedAt);
        return () => window.removeEventListener("popstate", readCreatedAt);
    }, []);

    const allClientsHref = isResellerReport ? "/reports/reseller-clients" : "/clients";
    const titleKey = isResellerReport ? "menu.reports.reseller_clients.title" : "client.title_plural";

    const [filterValue, setFilter] = useState<string | null>(null);
    const [activityFilter, setActivityFilter] = useState<ClientActivityFilter | null>(null);
    // The list filters (search, status, zone…). The activity counts take these too, so they match the rows.
    const filterParams = useMemo(() => {
        const queryParams: Record<string, string> = filterValue
            ? (Object.fromEntries(new URLSearchParams(filterValue)) as Record<string, string>)
            : {};

        if (showNewClientsThisMonth) {
            queryParams.created_at = NEW_CLIENTS_THIS_MONTH;
        }

        return Object.keys(queryParams).length > 0 ? queryParams : undefined;
    }, [filterValue, showNewClientsThisMonth]);

    // The selected count is left out of the counts' own request, or the other two would drop to 0.
    const params = useMemo(() => {
        if (!activityFilter || isResellerReport) return filterParams;
        return { ...filterParams, ...ACTIVITY_PARAMS[activityFilter] };
    }, [filterParams, activityFilter, isResellerReport]);

    const { data, isLoading, isFetching, setCurrentPage, error: listError } =
        useApiQuery<PaginatedApiResponse<ClientRow>>({
            queryKey: isResellerReport ? ["reseller-clients"] : ["clients"],
            url: isResellerReport ? "resellers/clients" : "clients",
            params,
            enabled: filterReady && canListClients,
        });

    const clients = data?.data?.data ?? [];
    const pagination = data?.data?.pagination;
    const onlineStatusIds = useMemo(
        () => clients.map((client) => getClientId(client) ?? "").filter((id) => id.length > 0),
        [clients],
    );

    const FormLink = () => (
        <MyButton
            action="add"
            size={isMobile ? "icon" : "default"}
            variant="default"
            title={isMobile ? undefined : t("common.add")}
            aria-label={t("common.add")}
            url="/clients/create"
        />
    );

    const toolbarTitle = pagination?.total
        ? `${t(titleKey)} (${pagination.total})`
        : t(titleKey);

    const toolbar: DataTableToolbarConfig = {
        title: toolbarTitle,
        start: [
            { key: "activity", node: <ClientCount params={filterParams} selected={activityFilter} onSelect={setActivityFilter} />, show: !isResellerReport, mobile: "row" },
        ],
        beforeFilter: [
            { key: "bulk-recharge", node: <BulkRechargeButton />, show: canBulkRecharge },
            { key: "missing-invoices", node: <MissingInvoiceButton />, show: canCreateMissingInvoices },
        ],
        page: "clients",
        features: {
            columns: true,
            filter: {
                filter: isResellerReport ? ResellerClientFilterSchema({ showNetwork, showLocked }) : ClientFilterSchema({ showNetwork, showSharedPhone: true, showLocked }),
                simpleSearch: variant === "default",
            },
            add: canCreateClient ? FormLink : undefined,
        },
    };

    if (!canListClients) {
        return (
            <p className="py-6 text-center text-sm text-muted-foreground">
                {t("subscription.feature_not_in_plan")}
            </p>
        );
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
            {showNewClientsThisMonth && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-foreground">
                    <span>{t("client.new_this_month.notice")}</span>
                    <MyButton
                        action="reset"
                        variant="outline"
                        size="sm"
                        title="client.new_this_month.show_all"
                        onClick={() => {
                            setCreatedAtFromBrowser("");
                            router.replace(allClientsHref);
                        }}
                    />
                </div>
            )}
            <ClientOnlineStatusProvider clientIds={onlineStatusIds}>
                <DataTable
                    error={listError}
                    toolbar={toolbar}
                    data={clients}
                    setFilter={setFilter}
                    columns={columns}
                    pagination={pagination}
                    setCurrentPage={setCurrentPage}
                    isLoading={!filterReady || isLoading}
                    isFetching={isFetching}
                    queryKey={isResellerReport ? "reseller-clients" : "clients"}
                />
            </ClientOnlineStatusProvider>
        </div>
    );
};

export default ClientTable;
