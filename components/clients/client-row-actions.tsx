"use client";

import MyButton from "@/components/my-button";
import MyTooltip from "@/components/my-tooltip";
import { MyDialog } from "@/components/my-dialog";
import {
    DialogDescription,
    DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { usePermissions, useProfile, useSettings } from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import { Row } from "@tanstack/react-table";
import {
    ArrowRightLeft,
    CreditCard,
    Edit,
    Eye,
    FilePlus,
    FileText,
    Link,
    Lock,
    MapPin,
    MessageSquare,
    Package,
    RotateCcw,
    Router,
    Ticket,
    Trash2,
    TriangleAlert,
    Unlock,
    Wallet,
} from "lucide-react";
import { FC, useState } from "react";
import { useTranslation } from "react-i18next";
import LazyBulkInvoicePayDialog from "@/components/invoices/lazy-bulk-invoice-pay-dialog";
import ClientChangePackageDialog from "@/components/clients/client-change-package-dialog";
import ClientSwitchDialog from "@/components/clients/client-switch-dialog";
import ClientLockDialog, { useCanLockClients } from "@/components/clients/client-lock-dialog";
import ClientSessionResetDialog from "@/components/clients/client-session-reset-dialog";
import ClientSmsDialog from "@/components/clients/client-sms";
import { ClientRow, getClientId } from "@/components/clients/client-type";
import { isCorporateClient } from "@/components/clients/client-kind";
import ClientViewLink from "@/components/clients/view-mode/client-view-link";
import { useClientViewOpening } from "@/components/clients/view-mode/use-client-view-opening";
import dynamic from "next/dynamic";
import { ResellerRechargeDialog } from "@/components/wallets/reseller-recharge";
import { ClientWalletRechargeDialog } from "@/components/wallets/wallet-transaction";
import { clientTotalDue } from "@/components/clients/client-due";
import { RowActions, type RowAction, type RowDialogState } from "@/components/data-table/row-actions/row-actions";

const ClientTicketDialog = dynamic(() => import("@/components/clients/client-ticket"), { ssr: false });
const ClientPaymentLinkDialog = dynamic(() => import("@/components/clients/client-payment-link-dialog"), { ssr: false });
const ClientBindOnuDialog = dynamic(() => import("@/components/clients/client-bind-onu-dialog"), { ssr: false });
const ClientAddMapDialog = dynamic(() => import("@/components/clients/client-add-map-dialog"), { ssr: false });
const ClientInvoiceCreateDialog = dynamic(() => import("@/components/clients/client-invoice-create-dialog"), { ssr: false });

interface ClientRowActionsProps {
    row: Row<ClientRow>;
}

/**
 * A client row's actions. Shown as a ⋯ menu with a quick "View" next to it, or as
 * icons (⚙ → Row actions on the clients list). Each dialog is mounted only while open.
 */
const ClientRowActions: FC<ClientRowActionsProps> = ({ row }) => {
    const { t } = useTranslation();
    const { settings } = useSettings();
    const { client_edit_open_on_new_tab } = settings;
    const canLockClients = useCanLockClients();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const isResellerUser = !!profile?.reseller;
    const client = row.original;
    const clientId = getClientId(client) ?? "";
    const isLocked = client.is_locked === true;
    const dueAmount = clientTotalDue(client.invoiceDue);
    // Modal / drawer: the eye shows a spinner from the click until the view is on screen.
    const viewOpening = useClientViewOpening(clientId);

    // Order = priority: in the icons style the first five are buttons, the rest go under ⋯.
    const actions: RowAction[] = [
        {
            key: "view",
            label: "client.actions.view",
            icon: Eye,
            permitted: hasPermission("clients.show"),
            loading: viewOpening,
            link: (props) => <ClientViewLink clientId={clientId} {...props} />,
        },
        {
            key: "edit",
            label: "client.actions.edit",
            icon: Edit,
            permitted: hasPermission("clients.edit"),
            href: `/clients/edit/${clientId}`,
            newTab: !!client_edit_open_on_new_tab,
        },
        {
            key: "pay",
            label: "client.actions.pay",
            icon: CreditCard,
            permitted: hasPermission("invoices.pay"),
            // After paying, the dialog closes, shows the receipt, and refreshes the list when that closes.
            keepMounted: true,
            dialog: (state) => (
                <LazyBulkInvoicePayDialog
                    invoiceDue={client.invoiceDue ?? []}
                    walletBalance={client.wallet?.balance}
                    client={client}
                    {...state}
                />
            ),
        },
        {
            key: "sms",
            label: "client.actions.sms",
            icon: MessageSquare,
            permitted: hasPermission("sms-send.access"),
            visible: !!client.phone,
            dialog: (state) => <ClientSmsDialog client={client} {...state} />,
        },
        {
            key: "reset_session",
            label: "client.actions.reset_session",
            icon: RotateCcw,
            permitted: hasPermission("clients.reset.session"),
            // A corporate client has no PPPoE session to reset.
            visible: !isCorporateClient(client.type),
            dialog: (state) => <ClientSessionResetDialog clientId={clientId} {...state} />,
        },
        {
            key: "change_package",
            label: "client.actions.change_package",
            icon: Package,
            permitted: hasPermission("clients.change.package"),
            dialog: (state) => <ClientChangePackageDialog client={client} {...state} />,
        },
        {
            key: "create_invoice",
            label: "client.actions.create_invoice",
            icon: FilePlus,
            permitted: hasPermission("invoices.create"),
            dialog: (state) => <ClientInvoiceCreateDialog client={client} {...state} />,
        },
        {
            key: "invoice_history",
            label: "client.actions.invoice_history",
            icon: FileText,
            permitted: hasPermission("invoices.access"),
            href: `/invoices/client/${clientId}`,
        },
        {
            key: "ticket",
            label: "client.actions.tickets",
            icon: Ticket,
            permitted: hasPermission("tickets.create"),
            dialog: (state) => <ClientTicketDialog client={client} clientUuid={clientId} {...state} />,
        },
        {
            key: "payment_link",
            label: "client.actions.payment_link",
            icon: Link,
            permitted: hasPermission("clients.payment-link"),
            // Only a client who owes something has a reason to get the link.
            visible: dueAmount > 0,
            dialog: (state) => (
                <ClientPaymentLinkDialog client={client} clientUuid={clientId} dueAmount={dueAmount} {...state} />
            ),
        },
        {
            key: "bind-onu",
            label: "client.actions.bind_onu",
            icon: Router,
            permitted: hasPermission("clients.onu-bind"),
            dialog: (state) => <ClientBindOnuDialog client={client} clientUuid={clientId} {...state} />,
        },
        {
            key: "recharge",
            // A reseller recharges the client by days; the company takes an advance payment.
            label: isResellerUser ? "client.actions.client_recharge" : "client.actions.advance_payment",
            icon: Wallet,
            permitted: hasPermission("clients.advanced-payment") || hasPermission("clients.wallet-recharge"),
            dialog: (state) => isResellerUser ? (
                <ResellerRechargeDialog client={client} {...state} />
            ) : (
                <ClientWalletRechargeDialog
                    clientUuid={clientId}
                    client={client}
                    dueAmount={dueAmount}
                    {...state}
                />
            ),
        },
        {
            key: "lock",
            label: isLocked ? "client.actions.unlock" : "client.actions.lock",
            icon: isLocked ? Unlock : Lock,
            permitted: canLockClients,
            dialog: (state) => <ClientLockDialog clientId={clientId} isLocked={isLocked} {...state} />,
        },
        {
            key: "map",
            label: "client.actions.add_map",
            icon: MapPin,
            permitted: hasPermission("clients.map.add"),
            dialog: (state) => <ClientAddMapDialog clientId={clientId} {...state} />,
        },
        {
            key: "switch",
            label: "client.actions.client_switch",
            icon: ArrowRightLeft,
            permitted: hasPermission("clients.switch.reseller") && !isResellerUser,
            dialog: (state) => <ClientSwitchDialog client={client} {...state} />,
        },
        {
            key: "delete",
            label: "client.actions.delete",
            icon: Trash2,
            danger: true,
            permitted: hasPermission("clients.delete"),
            dialog: (state) => <ClientDeleteDialog clientId={clientId} {...state} />,
        },
    ];

    return (
        <RowActions
            actions={actions}
            defaultStyle="dropdown"
            pinned={["view"]}
            adornment={isLocked && (
                <MyTooltip content="client.lock.locked" placement="top" delay={0}>
                    <span
                        className="inline-flex h-8 w-8 items-center justify-center text-muted-foreground"
                        aria-label={t("client.lock.locked")}
                    >
                        <Lock className="h-4 w-4" aria-hidden />
                    </span>
                </MyTooltip>
            )}
        />
    );
};

/** Confirms deleting a client, optionally from MikroTik too. */
function ClientDeleteDialog({ clientId, open, onOpenChange }: { clientId: string } & RowDialogState) {
    const { t } = useTranslation();
    const [mikrotikDelete, setMikrotikDelete] = useState(false);

    const { mutateAsync: deleteClient, isPending: isDeleting } = useApiMutation({
        url: mikrotikDelete
            ? `/clients/${clientId}?mikrotik_delete=true`
            : `/clients/${clientId}`,
        method: "DELETE",
        invalidateKeys: "clients",
        successMessage: "common.item_deleted_successfully",
        defaultErrorMessage: "common.delete_failed",
    });

    const handleDelete = async (close: () => void) => {
        await deleteClient();
        close();
    };

    const handleOpenChange = (next: boolean) => {
        onOpenChange(next);
        if (!next) setMikrotikDelete(false);
    };

    return (
        <MyDialog
            open={open}
            onOpenChange={handleOpenChange}
            size="sm"
            loading={isDeleting}
            footer={({ close, loading }) => (
                <>
                    <MyButton
                        action="cancel"
                        variant="outline"
                        size="default"
                        onClick={close}
                        disabled={loading}
                        title={t("common.cancel")}
                    />
                    <MyButton
                        action="delete"
                        variant="default"
                        size="default"
                        onClick={() => handleDelete(close)}
                        disabled={loading}
                        loading={loading}
                        title={t("common.delete")}
                    />
                </>
            )}
        >
            <div className="flex flex-col items-center text-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                    <TriangleAlert className="h-8 w-8 text-destructive" />
                </div>
                <div className="space-y-2">
                    <DialogTitle className="text-center">
                        {t("common.confirm_delete")}
                    </DialogTitle>
                    <DialogDescription className="text-center">
                        {t("client.delete_confirmation")}
                    </DialogDescription>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                        checked={mikrotikDelete}
                        onCheckedChange={(checked) =>
                            setMikrotikDelete(checked === true)
                        }
                    />
                    <span className="text-sm text-muted-foreground">
                        {t("client.delete_mikrotik")}
                    </span>
                </label>
            </div>
        </MyDialog>
    );
}

export default ClientRowActions;
