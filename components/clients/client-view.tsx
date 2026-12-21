"use client";

import { FC, useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
    ArrowLeft,
    ArrowRightLeft,
    CreditCard,
    Edit,
    FilePlus,
    Link,
    Link2,
    Lock,
    MapPin,
    MessageSquare,
    MoreHorizontal,
    Package,
    PackagePlus,
    RotateCcw,
    Router,
    Ticket,
    Trash2,
    Unlock,
    Wallet,
    Wifi,
    type LucideIcon,
} from "lucide-react";
import { useClientDetail } from "@/components/clients/client-detail-query";
import { clientTotalDue } from "@/components/clients/client-due";
import { cn } from "@/lib/utils";
import { usePermissions, useProfile } from "@/context/app-provider";
import MyButton from "@/components/my-button";
import MyBadge from "@/components/my-badge";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import useInView from "@/hooks/use-in-view";
import ClientHistory from "@/components/clients/client-history";
import ClientBasicView from "@/components/clients/basic-view";
import ClientStatusToggle from "@/components/clients/client-status-toggle";
import TicketTable from "@/components/tickets/ticket-table";
import PaymentTable from "@/components/payments/payment-table";
import InvoiceTable from "@/components/invoices/invoice-table";
import ClientProductTable from "@/components/products/client-product-table";
import ClientOnuSection from "@/components/clients/client-onu-section";
import ClientLinkedSection, { ClientLinkedSkeleton } from "@/components/clients/linked/client-linked-section";
import { ClientIpPingButton } from "@/components/clients/client-router-info";
import type { OnuSummary } from "@/components/onu/onu-type";
import type { InvoiceRow } from "@/components/invoices/invoice-type";
import type { TicketRow } from "@/components/tickets/ticket-type";
import { clientViewPageHref } from "@/components/clients/view-mode/client-view-mode";
import ClientViewFrame, { type ClientViewVariant } from "@/components/clients/workspace/client-view-frame";
import { useClientViewActionKeys, type ClientViewAction } from "@/components/clients/workspace/client-view-action-keys";
import ClientPinSearch from "@/components/clients/workspace/client-pin-search";
import { useClientPins } from "@/components/clients/workspace/use-client-pins";
import { useClientViewSettings } from "@/components/clients/workspace/use-client-view-settings";
import { InPageActionsContext, type InPageActions } from "@/components/clients/workspace/in-page-actions";

// Every dialog, the drawer and the SMS list load their code the first time they are opened:
// opening the page downloads none of them.
const BulkInvoicePayDialog = dynamic(() => import("@/components/invoices/bulk-invoice-pay-dialog"), { ssr: false });
const ClientSmsDialog = dynamic(() => import("@/components/clients/client-sms"), { ssr: false });
const ClientTicketDialog = dynamic(() => import("@/components/clients/client-ticket"), { ssr: false });
const ClientAddMapDialog = dynamic(() => import("@/components/clients/client-add-map-dialog"), { ssr: false });
const ClientInvoiceCreateDialog = dynamic(() => import("@/components/clients/client-invoice-create-dialog"), {
    ssr: false,
});
const ClientChangePackageDialog = dynamic(() => import("@/components/clients/client-change-package-dialog"), {
    ssr: false,
});
const ClientBindOnuDialog = dynamic(() => import("@/components/clients/client-bind-onu-dialog"), { ssr: false });
const ClientRouterDialog = dynamic(() => import("@/components/clients/router/client-router-dialog"), { ssr: false });
const ClientPaymentLinkDialog = dynamic(() => import("@/components/clients/client-payment-link-dialog"), {
    ssr: false,
});
const ClientLinkDialog = dynamic(() => import("@/components/clients/linked/client-link-dialog"), { ssr: false });
const ClientUnlinkDialog = dynamic(() => import("@/components/clients/linked/client-unlink-dialog"), { ssr: false });
const ClientSwitchDialog = dynamic(() => import("@/components/clients/client-switch-dialog"), { ssr: false });
const ClientSessionResetDialog = dynamic(() => import("@/components/clients/client-session-reset-dialog"), {
    ssr: false,
});
const ClientLockDialog = dynamic(() => import("@/components/clients/client-lock-dialog"), { ssr: false });
const ClientDeleteDialog = dynamic(() => import("@/components/clients/workspace/client-delete-dialog"), { ssr: false });
const ClientEditDrawer = dynamic(() => import("@/components/clients/workspace/client-edit-drawer"), { ssr: false });
const ClientTicketPanelDialog = dynamic(() => import("@/components/clients/workspace/client-ticket-panel-dialog"), {
    ssr: false,
});
const ClientInvoiceEditDialog = dynamic(
    () => import("@/components/clients/workspace/client-form-dialogs").then((module) => module.ClientInvoiceEditDialog),
    { ssr: false },
);
const ClientProductIssueDialog = dynamic(
    () =>
        import("@/components/clients/workspace/client-form-dialogs").then((module) => module.ClientProductIssueDialog),
    { ssr: false },
);
const ResellerRechargeDialog = dynamic(
    () => import("@/components/wallets/reseller-recharge").then((module) => module.ResellerRechargeDialog),
    { ssr: false },
);
const ClientWalletRechargeDialog = dynamic(
    () => import("@/components/wallets/wallet-transaction").then((module) => module.ClientWalletRechargeDialog),
    { ssr: false },
);
const ClientSmsHistory = dynamic(() => import("@/components/clients/workspace/client-sms-history"), {
    ssr: false,
    // About the height of the table's own loading state.
    loading: () => <Skeleton className="h-64 w-full rounded-md" />,
});

interface Props {
    clientId: string;
    /** "overlay": inside the modal / drawer, whose top bar replaces the back button. */
    variant?: ClientViewVariant;
    /** The element that scrolls the view when it is not the window (the modal / drawer body). */
    scrollRoot?: Element | null;
    /** Shows another client in place (the modal / drawer). Without it the page goes to that client's page. */
    onNavigate?: (clientId: string) => void;
    /** Closes the modal / drawer (after the client was deleted). Without it the page goes to the client list. */
    onClose?: () => void;
}

/** Long page: every list shows its latest rows; the rest scroll inside the list's box. */
const PAGE_LIST_ROWS = 5;
/** Tabs: one list is on screen at a time, so it gets more room. */
const TAB_LIST_ROWS = 8;

const SECTIONS = ["invoices", "payments", "products", "tickets", "sms", "history"] as const;
type SectionId = (typeof SECTIONS)[number];

const SECTION_LABELS: Record<SectionId, string> = {
    invoices: "invoice.title_plural",
    payments: "payment.title_plural",
    products: "client.products.title",
    tickets: "ticket.title_plural",
    sms: "client.workspace.sms_history",
    history: "client.history.title",
};

/** The tab stays the same when the search or a pin loads another client. */
const TAB_STORAGE_KEY = "client-workspace-tab";

function readStoredTab(): SectionId | null {
    try {
        const stored = window.sessionStorage.getItem(TAB_STORAGE_KEY);
        return (SECTIONS as readonly string[]).includes(stored ?? "") ? (stored as SectionId) : null;
    } catch {
        return null;
    }
}

type DialogName =
    | "pay"
    | "invoice"
    | "ticket"
    | "sms"
    | "pay_link"
    | "edit"
    | "wallet"
    | "product"
    | "package"
    | "reset"
    | "lock"
    | "map"
    | "onu"
    | "router"
    | "link"
    | "unlink"
    | "switch"
    | "delete";

type Action = {
    /** Full name: the tooltip, the menu item and the screen reader name. */
    label: string;
    /** One word for a labelled button. Only the main actions have one. */
    short?: string;
    icon: LucideIcon;
    onClick: () => void;
    disabled?: boolean;
    destructive?: boolean;
};

/**
 * A list further down the long page asks the API only when it comes near the screen. The list is
 * rendered from the start, in its own loading state, so nothing changes size when it starts.
 */
function DeferredSection({
    children,
    scrollRoot,
}: {
    children: (enabled: boolean) => ReactNode;
    scrollRoot?: Element | null;
}) {
    const { ref, inView } = useInView({
        root: scrollRoot ?? null,
        rootMargin: "640px",
        triggerOnce: true,
    });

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

/**
 * Everything about one client on one screen: the record, the actions the user may take, and the client's
 * invoices, payments, products, tickets, messages and history. Used as the page and inside the modal / drawer.
 */
const ClientView: FC<Props> = ({ clientId, variant = "page", scrollRoot = null, onNavigate, onClose }) => {
    const isPage = variant === "page";
    const { t } = useTranslation();
    const router = useRouter();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const isResellerUser = !!profile?.reseller;
    const actionKeys = useClientViewActionKeys();
    const can = actionKeys.allowed;
    const { unpin, refresh } = useClientPins();
    const { settings } = useClientViewSettings();
    const tabsLayout = settings.list_layout === "tabs";
    const labelledButtons = settings.button_style === "labels";

    const [dialog, setDialog] = useState<DialogName | null>(null);
    // A dialog is mounted (and its code downloaded) the first time it is opened, then kept for its closing animation.
    const [opened, setOpened] = useState<ReadonlySet<DialogName>>(() => new Set<DialogName>());
    const [editingInvoice, setEditingInvoice] = useState<InvoiceRow | null>(null);
    const [invoiceEditUsed, setInvoiceEditUsed] = useState(false);
    const [openTicket, setOpenTicket] = useState<TicketRow | null>(null);
    const [ticketPanelUsed, setTicketPanelUsed] = useState(false);
    const [tab, setTab] = useState<SectionId>("invoices");
    // Tabs: a list asks the API the first time its tab is opened, and stays loaded after that.
    const [visited, setVisited] = useState<ReadonlySet<SectionId>>(() => new Set<SectionId>(["invoices"]));

    const { data, isLoading, isPlaceholderData } = useClientDetail(clientId);
    const client = data?.data;
    // The list row lacks detail-only fields; actions wait for the full record.
    const isSummary = isPlaceholderData;
    const viewId = (client && getClientId(client)) ?? clientId;

    const open = (name: DialogName) => {
        setOpened((current) => (current.has(name) ? current : new Set(current).add(name)));
        setDialog(name);
    };
    const onOpenChange = (name: DialogName) => (next: boolean) => setDialog(next ? name : null);

    const selectTab = (next: SectionId) => {
        setTab(next);
        setVisited((current) => (current.has(next) ? current : new Set(current).add(next)));
        try {
            window.sessionStorage.setItem(TAB_STORAGE_KEY, next);
        } catch {
            // The tab is simply not remembered.
        }
    };

    useEffect(() => {
        if (!tabsLayout) return;
        const stored = readStoredTab();
        if (stored && stored !== "invoices") {
            setTab(stored);
            setVisited((current) => new Set(current).add(stored));
        }
    }, [tabsLayout]);

    // Pins kept in the browser: an opened client's name, phone and status follow the record.
    useEffect(() => {
        if (client && !isSummary) refresh(viewId, client);
    }, [client, isSummary, viewId, refresh]);

    const inPageActions = useMemo<InPageActions>(
        () => ({
            editInvoice: (invoice) => {
                setInvoiceEditUsed(true);
                setEditingInvoice(invoice);
            },
            openTicket: (ticket) => {
                setTicketPanelUsed(true);
                setOpenTicket(ticket);
            },
        }),
        [],
    );

    if (!isLoading && !client) return null;

    const canCreateInvoice = can.invoice;
    const canCreateTicket = can.ticket;
    const canWallet = can.wallet;
    const canIssueProduct = can.product;
    const canSeeOnus = hasPermission("onus.access");
    const walletLabel = isResellerUser ? "client.actions.client_recharge" : "client.actions.advance_payment";

    const walletBalance = client?.wallet?.balance ?? 0;
    const isActive = client?.status === 1;
    const isLocked = client?.is_locked === true;
    const dueAmount = clientTotalDue(client?.invoiceDue);
    const busy = !client || isSummary;
    // The list row carries only the number of ONUs; the ONUs themselves come with the full record.
    const onuCount =
        client?.onus?.length ??
        (isSummary ? Number((client as { onus_count?: unknown } | undefined)?.onus_count) || 0 : 0);
    // Linked connections: the list row only says that there are some; they come with the full record.
    const linkedClients = client?.linked_clients ?? [];
    const showClient = (id: string) => (onNavigate ? onNavigate(id) : router.push(clientViewPageHref(id)));

    const sectionAllowed: Record<SectionId, boolean> = {
        invoices: true,
        payments: true,
        products: hasPermission("products-out.report"),
        tickets: true,
        sms: hasPermission("communication-logs.access"),
        history: true,
    };
    const sections = SECTIONS.filter((id) => sectionAllowed[id]);
    const activeTab = sections.includes(tab) ? tab : "invoices";

    // Every action; which of them this user gets, and in what order, comes from `useClientViewActionKeys`.
    const actions: Record<ClientViewAction, Action> = {
        pay: {
            label: "client.actions.pay",
            short: "client.actions.pay",
            icon: CreditCard,
            onClick: () => open("pay"),
        },
        invoice: {
            label: "client.actions.create_invoice",
            short: "client.workspace.short.invoice",
            icon: FilePlus,
            onClick: () => open("invoice"),
        },
        ticket: {
            label: "client.actions.tickets",
            short: "client.workspace.short.ticket",
            icon: Ticket,
            onClick: () => open("ticket"),
        },
        sms: {
            label: "client.actions.sms",
            short: "client.workspace.short.sms",
            icon: MessageSquare,
            // Always in the row (off without a phone), so the other buttons keep their place.
            disabled: !client?.phone,
            onClick: () => open("sms"),
        },
        pay_link: {
            label: "client.actions.payment_link",
            icon: Link,
            // Always in the row (off while nothing is due), so the other buttons keep their place.
            disabled: dueAmount <= 0,
            onClick: () => open("pay_link"),
        },
        edit: {
            label: "client.actions.edit",
            icon: Edit,
            onClick: () => open("edit"),
        },
        package: {
            label: "client.actions.change_package",
            icon: Package,
            onClick: () => open("package"),
        },
        reset: {
            label: "client.actions.reset_session",
            icon: RotateCcw,
            onClick: () => open("reset"),
        },
        wallet: { label: walletLabel, icon: Wallet, onClick: () => open("wallet") },
        product: {
            label: "client.workspace.issue_product",
            icon: PackagePlus,
            onClick: () => open("product"),
        },
        lock: {
            label: isLocked ? "client.actions.unlock" : "client.actions.lock",
            icon: isLocked ? Unlock : Lock,
            onClick: () => open("lock"),
        },
        map: {
            label: "client.actions.add_map",
            icon: MapPin,
            onClick: () => open("map"),
        },
        onu: {
            label: "client.actions.bind_onu",
            icon: Router,
            onClick: () => open("onu"),
        },
        router: {
            label: "client.actions.router",
            icon: Wifi,
            onClick: () => open("router"),
        },
        link: {
            label: "client.actions.link",
            icon: Link2,
            onClick: () => open("link"),
        },
        switch: {
            label: "client.actions.client_switch",
            icon: ArrowRightLeft,
            onClick: () => open("switch"),
        },
        delete: {
            label: "client.actions.delete",
            icon: Trash2,
            destructive: true,
            onClick: () => open("delete"),
        },
    };
    const iconButton = (key: ClientViewAction) => {
        const action = actions[key];
        return (
            <MyButton
                key={key}
                action="edit"
                icon={false}
                size="icon"
                disabled={action.disabled}
                onClick={action.onClick}
                tooltip={action.label}
                aria-label={t(action.label)}
                className={cn(action.destructive && "text-destructive hover:text-destructive")}
                data-testid={`client-action-${key}`}
            >
                <action.icon className="h-4 w-4" />
            </MyButton>
        );
    };

    const labelledButton = (key: ClientViewAction) => {
        const action = actions[key];
        return (
            <MyButton
                key={key}
                action="edit"
                icon={false}
                variant={key === "pay" ? "default" : "outline"}
                size="default"
                // The height of the search box and the icon buttons, so the row lines up.
                className="h-9 px-3"
                disabled={action.disabled}
                onClick={action.onClick}
                tooltip={action.label}
                aria-label={t(action.label)}
                data-testid={`client-action-${key}`}
            >
                <action.icon className="h-4 w-4" />
                <span>{t(action.short ?? action.label)}</span>
            </MyButton>
        );
    };

    /** The create button of a list. */
    const sectionAction: Record<SectionId, ReactNode> = {
        invoices: canCreateInvoice && (
            <MyButton
                action="create"
                size="sm"
                disabled={busy}
                onClick={() => open("invoice")}
                title="client.actions.create_invoice"
            />
        ),
        payments: canWallet && (
            <MyButton action="create" size="sm" disabled={busy} onClick={() => open("wallet")} title={walletLabel} />
        ),
        products: canIssueProduct && (
            <MyButton
                action="create"
                size="sm"
                disabled={busy}
                onClick={() => open("product")}
                title="client.workspace.issue_product"
            />
        ),
        tickets: canCreateTicket && (
            <MyButton
                action="create"
                size="sm"
                disabled={busy}
                onClick={() => open("ticket")}
                title="client.actions.tickets"
            />
        ),
        sms: can.sms && (
            <MyButton
                action="create"
                size="sm"
                disabled={busy || !client?.phone}
                onClick={() => open("sms")}
                title="client.actions.sms"
            />
        ),
        history: null,
    };

    const renderList = (id: SectionId, enabled: boolean, rows: number) => {
        switch (id) {
            case "invoices":
                return (
                    <InvoiceTable
                        key={clientId}
                        enabled={enabled}
                        filterValue={`client_uuid=${clientId}`}
                        tableToolBar={false}
                        reportsToolbar={true}
                        advancePayment={walletBalance}
                        maxVisibleRows={rows}
                    />
                );
            case "payments":
                return (
                    <PaymentTable
                        key={clientId}
                        enabled={enabled}
                        filterValue={`client_uuid=${clientId}`}
                        tableToolBar={false}
                        maxVisibleRows={rows}
                    />
                );
            case "products":
                return (
                    <ClientProductTable key={clientId} enabled={enabled} clientUuid={clientId} maxVisibleRows={rows} />
                );
            case "tickets":
                return (
                    <TicketTable
                        key={clientId}
                        enabled={enabled}
                        filterValue={`client_uuid=${clientId}`}
                        tableToolBar={false}
                        maxVisibleRows={rows}
                    />
                );
            case "sms":
                return (
                    <ClientSmsHistory key={clientId} enabled={enabled} clientUuid={clientId} maxVisibleRows={rows} />
                );
            case "history":
                return <ClientHistory key={clientId} enabled={enabled} clientId={clientId} maxVisibleRows={rows} />;
        }
    };

    return (
        <InPageActionsContext.Provider value={inPageActions}>
            <ClientViewFrame
                variant={variant}
                data-testid="client-workspace"
                header={
                    <>
                        <div className="flex min-h-9 shrink-0 items-center gap-3">
                            {isPage && (
                                <MyButton
                                    variant="default"
                                    size="icon"
                                    url="/clients"
                                    aria-label={t("client.workspace.back")}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                </MyButton>
                            )}
                            {/* The name is in the basic information below; the page keeps a heading for screen readers. */}
                            <h1 className="sr-only">{t("client.view_title")}</h1>
                            {!client ? (
                                <Skeleton className="h-9 w-[7.25rem] rounded-md" />
                            ) : hasPermission("clients.status") ? (
                                // A label, so a click on the word works the switch too.
                                <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 text-sm font-medium">
                                    <ClientStatusToggle
                                        client={client as ClientRow}
                                        confirm
                                        ariaLabel={t("client.status.label")}
                                    />
                                    {/* Both words take the cell, so the box is as wide for "Active" as for "Inactive". */}
                                    <span className="grid">
                                        <span className={cn("col-start-1 row-start-1", !isActive && "invisible")}>
                                            {t("common.active")}
                                        </span>
                                        <span className={cn("col-start-1 row-start-1", isActive && "invisible")}>
                                            {t("common.inactive")}
                                        </span>
                                    </span>
                                </label>
                            ) : (
                                <MyBadge type={isActive ? "success" : "error"} variant="soft" size="sm" icon={false}>
                                    {isActive ? t("common.active") : t("common.inactive")}
                                </MyBadge>
                            )}
                        </div>
                        {hasPermission("clients.access") && (
                            <div className="min-w-0 flex-1 basis-64">
                                <ClientPinSearch
                                    currentClientId={viewId}
                                    currentClient={client as ClientRow | undefined}
                                    onSelect={showClient}
                                />
                            </div>
                        )}
                        <fieldset
                            disabled={busy}
                            aria-busy={busy}
                            className="ml-auto flex min-w-0 flex-wrap items-center gap-2"
                            data-button-style={settings.button_style}
                            data-testid="client-view-actions"
                        >
                            {labelledButtons ? (
                                <>
                                    {actionKeys.main.map(labelledButton)}
                                    <ClientIpPingButton clientId={viewId} />
                                    {actionKeys.others.length > 0 && (
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <MyButton
                                                    action="edit"
                                                    icon={false}
                                                    size="icon"
                                                    aria-label={t("client.workspace.more_actions")}
                                                    data-testid="client-workspace-more"
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </MyButton>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" collisionPadding={8} className="min-w-52">
                                                {actionKeys.others.map((key) => {
                                                    const action = actions[key];
                                                    return (
                                                        <div key={key}>
                                                            {action.destructive && <DropdownMenuSeparator />}
                                                            <DropdownMenuItem
                                                                disabled={action.disabled}
                                                                onSelect={action.onClick}
                                                                className={cn(
                                                                    action.destructive &&
                                                                        "text-destructive focus:text-destructive",
                                                                )}
                                                            >
                                                                <action.icon className="mr-2 h-4 w-4" />
                                                                {t(action.label)}
                                                            </DropdownMenuItem>
                                                        </div>
                                                    );
                                                })}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    )}
                                </>
                            ) : (
                                <>
                                    {actionKeys.main.map(iconButton)}
                                    {actionKeys.others.filter((key) => !actions[key].destructive).map(iconButton)}
                                    <ClientIpPingButton clientId={viewId} />
                                    {actionKeys.others.filter((key) => actions[key].destructive).map(iconButton)}
                                </>
                            )}
                        </fieldset>
                    </>
                }
            >
                <ClientBasicView client={client as ClientRow | undefined} summaryOnly={isSummary} />

                {canSeeOnus && client && (client.onus?.length ?? 0) > 0 && (
                    <ClientOnuSection
                        onus={(client.onus ?? []) as unknown as OnuSummary[]}
                        client={{ id: viewId, name: client.name }}
                    />
                )}
                {canSeeOnus && !client?.onus && onuCount > 0 && <ClientOnuSkeleton count={onuCount} />}

                {linkedClients.length > 0 ? (
                    <ClientLinkedSection
                        linked={linkedClients}
                        onOpen={showClient}
                        onUnlink={can.link && !busy ? () => open("unlink") : undefined}
                    />
                ) : (
                    client?.is_linked === true && !client.linked_clients && <ClientLinkedSkeleton />
                )}

                {tabsLayout ? (
                    <section className="space-y-3 border-t pt-4" data-list-layout="tabs">
                        <div className="flex flex-wrap items-center gap-2">
                            <div
                                role="tablist"
                                aria-label={t("client.workspace.records")}
                                className="flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1"
                            >
                                {sections.map((id) => (
                                    <button
                                        key={id}
                                        type="button"
                                        role="tab"
                                        id={`client-workspace-tab-${id}`}
                                        aria-selected={activeTab === id}
                                        aria-controls={`client-workspace-panel-${id}`}
                                        onClick={() => selectTab(id)}
                                        className={cn(
                                            "h-8 shrink-0 whitespace-nowrap rounded-md px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                            activeTab === id
                                                ? "bg-background text-foreground shadow-sm"
                                                : "text-muted-foreground hover:text-foreground",
                                        )}
                                    >
                                        {t(SECTION_LABELS[id])}
                                    </button>
                                ))}
                            </div>
                            {/* The same height with or without a button, so the list below never moves. */}
                            <div className="ml-auto flex min-h-10 items-center">{sectionAction[activeTab]}</div>
                        </div>

                        {sections.map((id) => (
                            <div
                                key={id}
                                role="tabpanel"
                                id={`client-workspace-panel-${id}`}
                                aria-labelledby={`client-workspace-tab-${id}`}
                                hidden={activeTab !== id}
                            >
                                {/* A tab that was never opened renders nothing and asks the API nothing. */}
                                {(visited.has(id) || activeTab === id) && renderList(id, true, TAB_LIST_ROWS)}
                            </div>
                        ))}
                    </section>
                ) : (
                    sections.map((id) => (
                        <section
                            key={id}
                            className="border-t pt-4"
                            id={`client-workspace-panel-${id}`}
                            data-list-layout="page"
                        >
                            <div className="mb-2 flex min-h-9 flex-wrap items-center gap-2">
                                <h2 className="text-md font-semibold">{t(SECTION_LABELS[id])}</h2>
                                <div className="ml-auto">{sectionAction[id]}</div>
                            </div>
                            <DeferredSection scrollRoot={scrollRoot}>
                                {(enabled) => renderList(id, enabled, PAGE_LIST_ROWS)}
                            </DeferredSection>
                        </section>
                    ))
                )}

                {client && (
                    <>
                        {opened.has("pay") && (
                            <BulkInvoicePayDialog
                                invoiceDue={client.invoiceDue ?? []}
                                walletBalance={client.wallet?.balance}
                                client={client}
                                open={dialog === "pay"}
                                onOpenChange={onOpenChange("pay")}
                            />
                        )}
                        {opened.has("invoice") && (
                            <ClientInvoiceCreateDialog
                                client={client}
                                open={dialog === "invoice"}
                                onOpenChange={onOpenChange("invoice")}
                            />
                        )}
                        {opened.has("ticket") && (
                            <ClientTicketDialog
                                client={client}
                                clientUuid={clientId}
                                open={dialog === "ticket"}
                                onOpenChange={onOpenChange("ticket")}
                            />
                        )}
                        {opened.has("sms") && (
                            <ClientSmsDialog
                                client={client}
                                open={dialog === "sms"}
                                onOpenChange={onOpenChange("sms")}
                            />
                        )}
                        {opened.has("edit") && (
                            <ClientEditDrawer
                                clientId={viewId}
                                open={dialog === "edit"}
                                onOpenChange={onOpenChange("edit")}
                            />
                        )}
                        {opened.has("wallet") &&
                            (isResellerUser ? (
                                <ResellerRechargeDialog
                                    client={client}
                                    open={dialog === "wallet"}
                                    onOpenChange={onOpenChange("wallet")}
                                />
                            ) : (
                                <ClientWalletRechargeDialog
                                    clientUuid={viewId}
                                    client={client}
                                    dueAmount={dueAmount}
                                    open={dialog === "wallet"}
                                    onOpenChange={onOpenChange("wallet")}
                                />
                            ))}
                        {opened.has("product") && (
                            <ClientProductIssueDialog
                                clientUuid={viewId}
                                clientName={client.name}
                                open={dialog === "product"}
                                onOpenChange={onOpenChange("product")}
                            />
                        )}
                        {opened.has("package") && (
                            <ClientChangePackageDialog
                                client={client}
                                open={dialog === "package"}
                                onOpenChange={onOpenChange("package")}
                            />
                        )}
                        {opened.has("reset") && (
                            <ClientSessionResetDialog
                                clientId={viewId}
                                open={dialog === "reset"}
                                onOpenChange={onOpenChange("reset")}
                            />
                        )}
                        {opened.has("lock") && (
                            <ClientLockDialog
                                clientId={viewId}
                                isLocked={isLocked}
                                open={dialog === "lock"}
                                onOpenChange={onOpenChange("lock")}
                            />
                        )}
                        {opened.has("map") && (
                            <ClientAddMapDialog
                                clientId={viewId}
                                open={dialog === "map"}
                                onOpenChange={onOpenChange("map")}
                            />
                        )}
                        {opened.has("pay_link") && (
                            <ClientPaymentLinkDialog
                                client={client}
                                clientUuid={viewId}
                                dueAmount={dueAmount}
                                open={dialog === "pay_link"}
                                onOpenChange={onOpenChange("pay_link")}
                            />
                        )}
                        {opened.has("onu") && (
                            <ClientBindOnuDialog
                                client={client}
                                clientUuid={viewId}
                                open={dialog === "onu"}
                                onOpenChange={onOpenChange("onu")}
                            />
                        )}
                        {opened.has("router") && (
                            <ClientRouterDialog
                                client={client}
                                clientUuid={viewId}
                                open={dialog === "router"}
                                onOpenChange={onOpenChange("router")}
                            />
                        )}
                        {opened.has("link") && (
                            <ClientLinkDialog
                                client={client}
                                clientUuid={viewId}
                                open={dialog === "link"}
                                onOpenChange={onOpenChange("link")}
                            />
                        )}
                        {opened.has("unlink") && (
                            <ClientUnlinkDialog
                                clientUuid={viewId}
                                open={dialog === "unlink"}
                                onOpenChange={onOpenChange("unlink")}
                            />
                        )}
                        {opened.has("switch") && (
                            <ClientSwitchDialog
                                client={client}
                                open={dialog === "switch"}
                                onOpenChange={onOpenChange("switch")}
                            />
                        )}
                        {opened.has("delete") && (
                            <ClientDeleteDialog
                                clientId={viewId}
                                open={dialog === "delete"}
                                onOpenChange={onOpenChange("delete")}
                                onDeleted={() => {
                                    unpin(viewId);
                                    if (onClose) onClose();
                                    else router.push("/clients");
                                }}
                            />
                        )}
                        {invoiceEditUsed && (
                            <ClientInvoiceEditDialog
                                clientUuid={viewId}
                                invoice={editingInvoice}
                                onClose={() => setEditingInvoice(null)}
                            />
                        )}
                        {ticketPanelUsed && (
                            <ClientTicketPanelDialog ticket={openTicket} onClose={() => setOpenTicket(null)} />
                        )}
                    </>
                )}
            </ClientViewFrame>
        </InPageActionsContext.Provider>
    );
};

export default ClientView;
