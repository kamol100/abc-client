"use client";

import { FC, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
    ArrowLeft,
    CreditCard,
    FilePlus,
    MapPin,
    MessageSquare,
    Package,
    RotateCcw,
    Ticket,
} from "lucide-react";
import { useClientDetail } from "@/components/clients/client-detail-query";
import { cn } from "@/lib/utils";
import { usePermissions, useProfile } from "@/context/app-provider";
import MyButton from "@/components/my-button";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import { Badge } from "@/components/ui/badge";
import ClientHistory from "@/components/clients/client-history";
import ClientLockDialog, { useCanLockClients } from "@/components/clients/client-lock-dialog";
import ClientBasicView from "@/components/clients/basic-view";
import { Skeleton } from "@/components/ui/skeleton";
import useInView from "@/hooks/use-in-view";
import BulkInvoicePayDialog from "@/components/invoices/bulk-invoice-pay-dialog";
import ClientChangePackageDialog from "@/components/clients/client-change-package-dialog";
import ClientSwitchDialog from "@/components/clients/client-switch-dialog";
import ClientSessionResetDialog from "@/components/clients/client-session-reset-dialog";
import TicketTable from "@/components/tickets/ticket-table";
import PaymentTable from "@/components/payments/payment-table";
import InvoiceTable from "@/components/invoices/invoice-table";
import ClientProductTable from "@/components/products/client-product-table";
import ClientOnuSection from "@/components/clients/client-onu-section";
import { ClientIpPingButton } from "@/components/clients/client-router-info";
import type { OnuSummary } from "@/components/onu/onu-type";
import ClientViewSearch from "@/components/clients/client-view-search";
import { clientViewPageHref } from "@/components/clients/view-mode/client-view-mode";

const ClientSmsDialog = dynamic(() => import("@/components/clients/client-sms"), { ssr: false });
const ClientTicketDialog = dynamic(() => import("@/components/clients/client-ticket"), { ssr: false });
const ClientAddMapDialog = dynamic(() => import("@/components/clients/client-add-map-dialog"), { ssr: false });
const ClientInvoiceCreateDialog = dynamic(() => import("@/components/clients/client-invoice-create-dialog"), { ssr: false });

interface Props {
    clientId: string;
    /** "overlay": inside the modal / drawer, whose top bar replaces the back button. */
    variant?: "page" | "overlay";
    /** The element that scrolls the view when it is not the window (the modal / drawer body). */
    scrollRoot?: Element | null;
    /** Shows another client in place (the modal / drawer). Without it the page goes to that client's page. */
    onNavigate?: (clientId: string) => void;
}

/** Lists in the details view show the latest rows (the API sends newest first); the rest scroll. */
const DETAIL_LIST_ROWS = 5;

/**
 * A list further down the view asks the API only when it comes near the screen. The list is
 * rendered from the start, in its own loading state, so nothing changes size when it starts.
 */
function DeferredSection({
    children,
    scrollRoot,
}: {
    children: (enabled: boolean) => ReactNode;
    scrollRoot?: Element | null;
}) {
    const { ref, inView } = useInView({ root: scrollRoot ?? null, rootMargin: "640px", triggerOnce: true });

    return <div ref={ref}>{children(inView)}</div>;
}

/** Stands in for the ONU block while only the list row is known (it says how many ONUs there are). */
function ClientOnuSkeleton({ count }: { count: number }) {
    return (
        <div className="border-t pt-4" aria-busy="true" data-client-onu-skeleton>
            <Skeleton className="mb-2 h-6 w-24" />
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {Array.from({ length: count }).map((_, index) => (
                    <li key={index} className="flex flex-col gap-3 rounded-lg border p-3">
                        <Skeleton className="h-10 w-40" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-5 w-48" />
                    </li>
                ))}
            </ul>
        </div>
    );
}

const ClientView: FC<Props> = ({ clientId, variant = "page", scrollRoot = null, onNavigate }) => {
    const { t } = useTranslation();
    const router = useRouter();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const isResellerUser = !!profile?.reseller;
    const canLockClients = useCanLockClients();
    const [resetOpen, setResetOpen] = useState(false);
    const [changePackageOpen, setChangePackageOpen] = useState(false);
    const [bulkPayOpen, setBulkPayOpen] = useState(false);
    const [smsOpen, setSmsOpen] = useState(false);
    const [ticketOpen, setTicketOpen] = useState(false);
    const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false);
    const canCreateInvoice = hasPermission("invoices.create");
    const [lockOpen, setLockOpen] = useState(false);
    const [mapOpen, setMapOpen] = useState(false);
    const [switchOpen, setSwitchOpen] = useState(false);
    const canAddMap = hasPermission("clients.map.add");
    const canSwitchClient = hasPermission("clients.switch.reseller") && !isResellerUser;
    const { data, isLoading, isPlaceholderData } = useClientDetail(clientId);

    const client = data?.data;
    // The list row lacks detail-only fields; actions wait for the full record.
    const isSummary = isPlaceholderData;
    const viewId = (client && getClientId(client)) ?? clientId;
    const canSeeOnus = hasPermission("onus.access");
    // The list row carries only the number of ONUs; the ONUs themselves come with the full record.
    const onuCount = client?.onus?.length ?? (isSummary ? Number((client as { onus_count?: unknown } | undefined)?.onus_count) || 0 : 0);

    if (!isLoading && !client) return null;

    // The detail API sends the wallet; the list row type does not have it.
    const walletBalance =
        (client as { wallet?: { balance?: number | string | null } | null } | undefined)?.wallet?.balance ?? 0;
    const isActive = client?.status === 1;
    const isLocked = client?.is_locked === true;

    // Page: it scrolls itself, which would clip the focus rings on the header's top and left edges.
    // The 4px padding gives them room; the negative margin keeps everything where it was.
    return (
        <div className={cn("space-y-6", variant === "page" && "-ml-1 -mt-1 overflow-auto pl-1 pr-3 pt-1")}>
            {/* The header and the cards are the same elements while loading: only the values are placeholders. */}
            {/*
              * One row: title, search (centred in the free space), buttons. When they do not fit (a narrow modal or
              * drawer, a phone), the buttons move to their own row on the right instead of squeezing the search.
              * Top-aligned, so the title, the search and the first row of buttons always line up.
              */}
            <div className="flex flex-wrap items-start gap-3">
                <div className="flex min-h-9 shrink-0 items-center gap-3">
                    {variant === "page" && (
                        <MyButton variant="default" size="icon" url="/clients">
                            <ArrowLeft className="h-4 w-4" />
                        </MyButton>
                    )}
                    <h1 className="text-lg font-semibold">{t("client.view_title")}</h1>
                    {client ? (
                        <Badge variant={isActive ? "default" : "destructive"}>
                            {isActive ? t("common.active") : t("common.inactive")}
                        </Badge>
                    ) : (
                        <Skeleton className="h-[22px] w-14 rounded-full" />
                    )}
                </div>
                {hasPermission("clients.access") && (
                    // Fills the space between the title and the buttons; below 16rem it gets a row of its own.
                    <div className="min-w-0 flex-1 basis-64">
                        <ClientViewSearch
                            currentClientId={viewId}
                            onSelect={(id) => (onNavigate ? onNavigate(id) : router.push(clientViewPageHref(id)))}
                        />
                    </div>
                )}
                <fieldset
                    disabled={!client || isSummary}
                    aria-busy={!client || isSummary}
                    className="ml-auto flex min-w-0 flex-wrap items-center gap-2"
                >
                    {hasPermission("invoices.pay") && (
                        <MyButton
                            action="edit"
                            icon={false}
                            size="icon"
                            onClick={() => setBulkPayOpen(true)}
                            tooltip="client.actions.pay"
                            aria-label={t("client.actions.pay")}
                        >
                            <CreditCard className="h-4 w-4" />
                        </MyButton>
                    )}
                    {hasPermission("clients.edit") && (
                        <MyButton
                            action="edit"
                            size="icon"
                            url={`/clients/edit/${viewId}`}
                            tooltip="client.actions.edit"
                            aria-label={t("client.actions.edit")}
                        />
                    )}
                    {canSwitchClient && (
                        <MyButton
                            action="move"
                            size="icon"
                            onClick={() => setSwitchOpen(true)}
                            tooltip="client.actions.client_switch"
                            aria-label={t("client.actions.client_switch")}
                        />
                    )}
                    <MyButton
                        action="edit"
                        icon={false}
                        size="icon"
                        onClick={() => setResetOpen(true)}
                        tooltip="client.actions.reset_session"
                        aria-label={t("client.actions.reset_session")}
                    >
                        <RotateCcw className="h-4 w-4" />
                    </MyButton>
                    <MyButton
                        action="edit"
                        icon={false}
                        size="icon"
                        onClick={() => setChangePackageOpen(true)}
                        tooltip="client.actions.change_package"
                        aria-label={t("client.actions.change_package")}
                    >
                        <Package className="h-4 w-4" />
                    </MyButton>
                    {canAddMap && (
                        <MyButton
                            action="edit"
                            icon={false}
                            size="icon"
                            onClick={() => setMapOpen(true)}
                            tooltip="client.actions.add_map"
                            aria-label={t("client.actions.add_map")}
                        >
                            <MapPin className="h-4 w-4" />
                        </MyButton>
                    )}
                    {hasPermission("tickets.create") && (
                        <MyButton
                            action="edit"
                            icon={false}
                            size="icon"
                            onClick={() => setTicketOpen(true)}
                            tooltip="client.actions.tickets"
                            aria-label={t("client.actions.tickets")}
                        >
                            <Ticket className="h-4 w-4" />
                        </MyButton>
                    )}
                    {canCreateInvoice && (
                        <MyButton
                            action="edit"
                            icon={false}
                            size="icon"
                            onClick={() => setCreateInvoiceOpen(true)}
                            tooltip="client.actions.create_invoice"
                            aria-label={t("client.actions.create_invoice")}
                        >
                            <FilePlus className="h-4 w-4" />
                        </MyButton>
                    )}
                    {hasPermission("sms-send.access") && (
                        <MyButton
                            action="edit"
                            icon={false}
                            size="icon"
                            // Always in the row (off without a phone), so the other buttons keep their place.
                            disabled={!client?.phone}
                            onClick={() => setSmsOpen(true)}
                            tooltip="client.actions.sms"
                            aria-label={t("client.actions.sms")}
                        >
                            <MessageSquare className="h-4 w-4" />
                        </MyButton>
                    )}
                    {canLockClients && (
                        <MyButton
                            action={isLocked ? "unlock" : "lock"}
                            size="icon"
                            onClick={() => setLockOpen(true)}
                            tooltip={isLocked ? "client.actions.unlock" : "client.actions.lock"}
                            aria-label={t(isLocked ? "client.actions.unlock" : "client.actions.lock")}
                        />
                    )}
                    <ClientIpPingButton clientId={viewId} />
                </fieldset>
            </div>

            <div className="w-full">
                <ClientBasicView
                    client={client as ClientRow | undefined}
                    summaryOnly={isSummary}
                />
            </div>
            {canSeeOnus && client && (client.onus?.length ?? 0) > 0 && (
                <ClientOnuSection
                    onus={(client.onus ?? []) as unknown as OnuSummary[]}
                    client={{ id: viewId, name: client.name }}
                />
            )}
            {canSeeOnus && !client?.onus && onuCount > 0 && <ClientOnuSkeleton count={onuCount} />}
            {client && (
                <>
                    <ClientSessionResetDialog
                        clientId={viewId}
                        open={resetOpen}
                        onOpenChange={setResetOpen}
                    />
                    <ClientSmsDialog
                        client={client}
                        open={smsOpen}
                        onOpenChange={setSmsOpen}
                    />
                    {canLockClients && (
                        <ClientLockDialog
                            clientId={viewId}
                            isLocked={isLocked}
                            open={lockOpen}
                            onOpenChange={setLockOpen}
                        />
                    )}
                    <ClientTicketDialog
                        client={client}
                        clientUuid={clientId}
                        open={ticketOpen}
                        onOpenChange={setTicketOpen}
                    />
                    {canCreateInvoice && (
                        <ClientInvoiceCreateDialog
                            client={client}
                            open={createInvoiceOpen}
                            onOpenChange={setCreateInvoiceOpen}
                        />
                    )}
                    <ClientChangePackageDialog
                        client={client}
                        open={changePackageOpen}
                        onOpenChange={setChangePackageOpen}
                    />
                    {canSwitchClient && (
                        <ClientSwitchDialog
                            client={client}
                            open={switchOpen}
                            onOpenChange={setSwitchOpen}
                        />
                    )}
                    {canAddMap && (
                        <ClientAddMapDialog
                            clientId={viewId}
                            open={mapOpen}
                            onOpenChange={setMapOpen}
                        />
                    )}

                    <BulkInvoicePayDialog
                        invoiceDue={client.invoiceDue ?? []}
                        walletBalance={client.wallet?.balance}
                        open={bulkPayOpen}
                        onOpenChange={setBulkPayOpen}
                    />
                </>
            )}
            <div className="border-t pt-4">
                <div className="text-md font-semibold mb-2">{t('invoice.title_plural')}:</div>
                <DeferredSection scrollRoot={scrollRoot}>
                    {(enabled) => (
                        <InvoiceTable
                            key={clientId}
                            enabled={enabled}
                            filterValue={`client_uuid=${clientId}`}
                            tableToolBar={false}
                            reportsToolbar={true}
                            advancePayment={walletBalance}
                            maxVisibleRows={DETAIL_LIST_ROWS}
                        />
                    )}
                </DeferredSection>
            </div>
            <div className="border-t pt-4">
                <div className="text-md font-semibold mb-2">{t('payment.title_plural')}:</div>
                <DeferredSection scrollRoot={scrollRoot}>
                    {(enabled) => (
                        <PaymentTable
                            key={clientId}
                            enabled={enabled}
                            filterValue={`client_uuid=${clientId}`}
                            tableToolBar={false}
                            maxVisibleRows={DETAIL_LIST_ROWS}
                        />
                    )}
                </DeferredSection>
            </div>
            {hasPermission("products-out.report") && (
                <div className="border-t pt-4">
                    <div className="text-md font-semibold mb-2">{t('client.products.title')}:</div>
                    <DeferredSection scrollRoot={scrollRoot}>
                        {(enabled) => (
                            <ClientProductTable key={clientId} enabled={enabled} clientUuid={clientId} maxVisibleRows={DETAIL_LIST_ROWS} />
                        )}
                    </DeferredSection>
                </div>
            )}
            <div className="border-t pt-4">
                <div className="text-md font-semibold mb-2">{t('ticket.title_plural')}:</div>
                <DeferredSection scrollRoot={scrollRoot}>
                    {(enabled) => (
                        <TicketTable
                            key={clientId}
                            enabled={enabled}
                            filterValue={`client_uuid=${clientId}`}
                            tableToolBar={false}
                            maxVisibleRows={DETAIL_LIST_ROWS}
                        />
                    )}
                </DeferredSection>
            </div>
            <div className="border-t pt-4">
                <div className="text-md font-semibold mb-2">{t('client.history.title')}:</div>
                <DeferredSection scrollRoot={scrollRoot}>
                    {(enabled) => (
                        <ClientHistory key={clientId} enabled={enabled} clientId={clientId} maxVisibleRows={DETAIL_LIST_ROWS} />
                    )}
                </DeferredSection>
            </div>
        </div>
    );
};

export default ClientView;
