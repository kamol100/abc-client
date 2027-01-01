"use client";

import { FC, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type DefaultValues, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { MyDialog } from "@/components/my-dialog";
import MyButton from "@/components/my-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Form } from "@/components/ui/form";
import DatePicker from "@/components/form/DatePicker";
import RadioField from "@/components/form/radio-field";
import TextareaField from "@/components/form/textarea-field";
import InputField from "@/components/form/input-field";
import CheckboxField from "@/components/form/checkbox-field";
import useApiMutation from "@/hooks/use-api-mutation";
import { formatMoney, toApiDateString, toNumber } from "@/lib/helper/helper";
import { InvoiceDueItem, type ClientRow } from "@/components/clients/client-type";
import { useClientDetail } from "@/components/clients/client-detail-query";
import { connectionIdentity } from "@/components/clients/linked/client-linked-type";
import {
    advanceUse,
    buildPayGroups,
    type PayGroup,
} from "@/components/invoices/bulk-pay-groups";
import { cn } from "@/lib/utils";
import {
    BulkInvoicePayFormInput,
    BulkInvoicePayInput,
    BulkInvoicePaySchema,
    InvoiceDetail,
    toPaidInvoices,
} from "@/components/invoices/invoice-type";
import { BadgePercent, FileText } from "lucide-react";
import dynamic from "next/dynamic";
import { fundBalanceHint } from "@/components/funds/fund-balance-hint";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions, useProfile, useSetting } from "@/context/app-provider";
import InvoiceDiscountDialog from "@/components/invoices/invoice-discount-dialog";
import InvoicePrintDialog from "@/components/invoices/invoice-print-dialog";
import { INVOICE_PAYMENT_FUNDS_API } from "@/components/invoices/payment-fund-access";
import { usePaymentFundAccess } from "@/components/invoices/use-payment-fund-access";

// `loading` gives the dropdown its own Suspense boundary. Without one, its code loading suspends the
// nearest boundary above the dialog and hides whatever the dialog was opened from.
const SelectDropdown = dynamic(() => import("@/components/select-dropdown"), {
    loading: () => (
        <div className="space-y-2" aria-hidden>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-full rounded-md" />
        </div>
    ),
});

const DISCOUNT_CLOSE_GUARD_MS = 300;

function applyInvoiceDiscount(item: InvoiceDueItem, amount: number): InvoiceDueItem {
    const discount = toNumber(item.discount) + amount;
    const lineDiscount = toNumber(item.line_total_discount);
    const afterDiscount = Math.max(
        toNumber(item.total_amount) - discount - lineDiscount,
        0,
    );

    return {
        ...item,
        discount,
        after_discount_amount: afterDiscount,
    };
}

function bulkPayDefaults(
    invoiceIds: string[],
    fundId: number | null | undefined,
): DefaultValues<BulkInvoicePayFormInput> {
    return {
        invoice_ids: invoiceIds,
        fund_id: fundId ?? undefined,
        payment_date: toApiDateString(new Date()) ?? "",
        status: "paid",
        partial_amount: 0,
        use_wallet: true,
        payment_sms: true,
        note: "",
    };
}

interface BulkInvoicePayDialogProps {
    invoiceDue: InvoiceDueItem[];
    /**
     * The advance the client holds in the wallet. When there is any, the dialog offers
     * to use it first; the payment is then only for what is left.
     */
    walletBalance?: number | null;
    /**
     * The client the bills belong to. When it has linked connections (one customer, several
     * connections), their unpaid bills are listed too, grouped by connection, so a collector
     * can take the money for all of them at once. A list row only says that it is linked
     * (`is_linked`); the connections are then loaded when the dialog opens.
     */
    client?: Pick<ClientRow, "id" | "uuid" | "name" | "sid" | "pppoe_username" | "is_linked" | "linked_clients"> | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/**
 * Opened from a list row, the linked connections arrive a moment later: the list keeps this
 * height from the start, so nothing below it moves. Opened from the client view they are
 * already known, and the list is only as tall as its bills (up to the same height).
 */
const LINKED_LIST_HEIGHT = "h-72";
const LINKED_LIST_MAX_HEIGHT = "max-h-72";

const BulkInvoicePayDialog: FC<BulkInvoicePayDialogProps> = ({
    invoiceDue,
    walletBalance,
    client,
    open,
    onOpenChange,
}) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    // Whole taka only, as the API takes it. A reseller's staff do not use a client wallet.
    const walletAvailable = profile?.reseller ? 0 : Math.floor(Math.max(toNumber(walletBalance), 0));
    const { assignedFundId, lockFund, blockSubmit, showUnassignedWarning } = usePaymentFundAccess();
    const canDiscount = hasPermission("invoices.apply-discount");
    const canChangePaymentDate = hasPermission("invoices.change-payment-date");
    // The "payment received" SMS goes out only with the "SMS after payment received" setting on.
    // Then the collector can leave it out of this collection; with the setting off there is nothing to tick.
    const paymentSmsOn = toNumber(useSetting("sms_after_payment_received")) === 1;
    // A reseller's staff do not use a client wallet.
    const usesWallet = !profile?.reseller;
    const clientId = client?.id ?? client?.uuid ?? "";
    // The list row does not carry the linked connections: read them from the client's detail.
    const needsLinked = !!client?.is_linked && client.linked_clients == null && clientId !== "";
    const { data: detail } = useClientDetail(clientId, { enabled: open && needsLinked });
    const loadedLinked = needsLinked ? detail?.data?.linked_clients : undefined;
    // Until the detail arrives the query answers with the list row, which has no connections.
    const linkedLoading = needsLinked && loadedLinked == null;
    const linkedClients = useMemo(() => client?.linked_clients ?? loadedLinked ?? [], [client?.linked_clients, loadedLinked]);
    const grouped = !!client?.is_linked || linkedClients.length > 0;
    // A discount given in this dialog changes a bill before the lists are loaded again: the
    // changed bills, by invoice uuid, for as long as the dialog is open.
    const [discounted, setDiscounted] = useState<Record<string, InvoiceDueItem>>({});
    // The opened client's group, then one per linked connection with its own bills and advance.
    const groups = useMemo<PayGroup[]>(
        () =>
            buildPayGroups({
                own: { name: client?.name ?? "", identity: client ? connectionIdentity(client) : "", invoiceDue, walletBalance },
                linked: linkedClients,
                usesWallet,
            }),
        [client, invoiceDue, walletBalance, linkedClients, usesWallet],
    );

    // Every bill in the dialog: the client's own, then each linked connection's (they join the
    // list when they are known: at once from the client view, after a moment from a list row).
    const invoices = useMemo(
        () => groups.flatMap((group) => group.invoices).map((item) => discounted[item.uuid] ?? item),
        [groups, discounted],
    );
    const discountLock = useRef(false);
    const discountApplied = useRef(false);
    const discountLockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const wasOpen = useRef(false);
    const allUuids = useMemo(() => invoices.map((item) => item.uuid), [invoices]);
    // Every bill starts ticked, the linked connections' too: the collector unticks what the
    // customer does not pay now.
    const [selectedIds, setSelectedIds] = useState<string[]>(() => invoiceDue.map((item) => item.uuid));
    // The bills already shown in this open. A bill joins the ticks once, when it first shows
    // (linked bills arrive a moment after a list row opens); one the collector unticked stays so.
    const shownIds = useRef<Set<string>>(new Set());
    // The bills the last payment paid. One receipt prints them all, the linked connections' too,
    // so its total is what the customer handed over.
    const [paidInvoices, setPaidInvoices] = useState<InvoiceDetail[]>([]);
    const [printOpen, setPrintOpen] = useState(false);
    // The invoices the last payment was sent for. The receipt prints only these.
    const submittedIds = useRef<string[]>([]);

    const form = useForm<BulkInvoicePayFormInput>({
        resolver: zodResolver(BulkInvoicePaySchema),
        defaultValues: bulkPayDefaults(invoiceDue.map((item) => item.uuid), assignedFundId),
    });

    const { handleSubmit, watch, setValue, setError, reset } = form;
    const status = watch("status");

    // A client list reuses the dialog of a row for whichever client the row shows next
    // (after a search, a page change or a refresh). Every open starts from this client's
    // bills (and its linked connections') only, so nothing chosen for an earlier client is
    // paid or printed with it.
    useEffect(() => {
        if (open && !wasOpen.current) {
            setDiscounted({});
            shownIds.current = new Set(allUuids);
            setSelectedIds(allUuids);
            reset(bulkPayDefaults(allUuids, assignedFundId));
            discountApplied.current = false;
        }
        wasOpen.current = open;
    }, [open, allUuids, reset, assignedFundId]);

    // Bills that show after the dialog opened (the linked connections, loaded for a list row) are ticked too.
    useEffect(() => {
        if (!open) return;
        const fresh = allUuids.filter((uuid) => !shownIds.current.has(uuid));
        if (fresh.length === 0) return;
        fresh.forEach((uuid) => shownIds.current.add(uuid));
        setSelectedIds((prev) => {
            const next = [...new Set([...prev, ...fresh])];
            setValue("invoice_ids", next);
            return next;
        });
    }, [open, allUuids, setValue]);

    useEffect(() => () => {
        if (discountLockTimer.current != null) clearTimeout(discountLockTimer.current);
    }, []);

    useEffect(() => {
        if (open) {
            setValue("payment_date", toApiDateString(new Date()) ?? "");
        }
    }, [open, setValue]);

    useEffect(() => {
        if (!open || assignedFundId == null) return;
        setValue("fund_id", assignedFundId);
    }, [open, assignedFundId, setValue]);

    const toggleInvoice = useCallback(
        (uuid: string, checked: boolean) => {
            setSelectedIds((prev) => {
                const next = checked
                    ? [...prev, uuid]
                    : prev.filter((id) => id !== uuid);
                setValue("invoice_ids", next);
                return next;
            });
        },
        [setValue],
    );

    /** A connection's tick box takes all of its bills. */
    const toggleGroup = useCallback(
        (uuids: string[], checked: boolean) => {
            setSelectedIds((prev) => {
                const next = checked
                    ? [...new Set([...prev, ...uuids])]
                    : prev.filter((id) => !uuids.includes(id));
                setValue("invoice_ids", next);
                return next;
            });
        },
        [setValue],
    );

    const toggleAll = useCallback(
        (checked: boolean) => {
            const next = checked ? allUuids : [];
            setSelectedIds(next);
            setValue("invoice_ids", next);
        },
        [allUuids, setValue],
    );

    const totals = useMemo(() => {
        // Added up in paisa, so many bills never drift by a fraction of a taka.
        const selected = invoices.filter((item) => selectedIds.includes(item.uuid));
        const sum = (pick: (item: InvoiceDueItem) => number) =>
            selected.reduce((total, item) => total + Math.round(pick(item) * 100), 0) / 100;
        return {
            amount: sum((i) => i.total_amount),
            discount: sum((i) => i.discount + i.line_total_discount),
            paid: sum((i) => i.amount_paid),
            due: sum((i) => i.after_discount_amount - i.amount_paid),
        };
    }, [invoices, selectedIds]);

    // The advance goes first; money is collected only for what is left. Each connection's
    // advance pays only that connection's own ticked bills.
    const advance = useMemo(() => advanceUse(groups, invoices, selectedIds), [groups, invoices, selectedIds]);
    // With one client the row names its whole advance, as before; with linked connections,
    // the advance of the connections that have a ticked bill.
    const walletOffered = grouped ? advance.available : walletAvailable;
    const useWallet = advance.available > 0 && watch("use_wallet") !== false;
    const fromWallet = useWallet ? advance.used : 0;
    const cashDue = Math.max(totals.due - fromWallet, 0);
    // The row is there from the start whenever any connection holds an advance, so ticking moves nothing.
    const showWalletRow = groups.some((group) => group.wallet > 0);

    // A part payment above what is due is refused at once, not on submit.
    const partialAmount = Number(watch("partial_amount")) || 0;
    const partialAboveDue = status === "partial" && partialAmount > cashDue;
    // Money to receive now. Without any, no fund is needed.
    const cashToCollect = status === "partial" ? partialAmount : cashDue;
    const needsFund = cashToCollect > 0;
    const submitBlocked = (blockSubmit && needsFund) || partialAboveDue;

    const handleDiscountOpenChange = useCallback((next: boolean) => {
        if (discountLockTimer.current != null) {
            clearTimeout(discountLockTimer.current);
            discountLockTimer.current = null;
        }
        if (next) {
            discountLock.current = true;
            return;
        }
        discountLockTimer.current = setTimeout(() => {
            discountLock.current = false;
            discountLockTimer.current = null;
        }, DISCOUNT_CLOSE_GUARD_MS);
    }, []);

    const handleDiscountApplied = useCallback((uuid: string, amount: number) => {
        discountApplied.current = true;
        const bill = invoices.find((item) => item.uuid === uuid);
        if (!bill) return;
        setDiscounted((current) => ({ ...current, [uuid]: applyInvoiceDiscount(bill, amount) }));
    }, [invoices]);

    const queryClient = useQueryClient();
    // Refetching while the host table shows its loading skeleton would unmount this
    // component and the print dialog with it, so lists refresh after printing.
    // The reseller client report has its own key; its due column must follow too.
    const refreshLists = useCallback(() => {
        ["clients", "reseller-clients", "invoices", "client-wallets", "wallet-transactions"].forEach((key) =>
            queryClient.invalidateQueries({ queryKey: [key] }),
        );
    }, [queryClient]);

    const handleOpenChange = useCallback(
        (next: boolean) => {
            if (!next && discountLock.current) return;
            if (!next && discountApplied.current) {
                discountApplied.current = false;
                refreshLists();
            }
            onOpenChange(next);
        },
        [onOpenChange, refreshLists],
    );

    const { mutate: submitBulkPay, isPending } = useApiMutation<
        unknown,
        BulkInvoicePayInput
    >({
        url: "invoices/bulk-pay",
        method: "POST",
        successMessage: "invoice.bulk_pay.success",
        onSuccess: (response) => {
            const sent = new Set(submittedIds.current);
            const paid = toPaidInvoices(response).filter((invoice) => sent.has(String(invoice.uuid)));
            setPaidInvoices(paid);
            setPrintOpen(paid.length > 0);
            discountApplied.current = false;
            onOpenChange(false);
            if (paid.length === 0) refreshLists();
        },
    });

    const handlePrintOpenChange = (nextOpen: boolean) => {
        if (nextOpen) {
            setPrintOpen(true);
            return;
        }
        setPrintOpen(false);
        refreshLists();
    };

    const onSubmit = (data: BulkInvoicePayInput) => {
        if (submitBlocked) return;
        // Only invoices listed in this dialog can be paid from it.
        const listed = new Set(invoices.map((item) => item.uuid));
        const invoiceIds = data.invoice_ids.filter((id) => listed.has(id));
        if (invoiceIds.length === 0) {
            setError("invoice_ids", {
                message: t("invoice.bulk_pay.errors.select_invoice"),
            });
            return;
        }
        // A part payment of nothing is allowed only when the advance pays something.
        if (data.status === "partial" && data.partial_amount <= 0 && fromWallet <= 0) {
            setError("partial_amount", {
                message: t("invoice.bulk_pay.partial_amount.errors.min"),
            });
            return;
        }
        const chosenFund = lockFund ? assignedFundId : Number(data.fund_id);
        const fundId = chosenFund != null && chosenFund >= 1 ? chosenFund : undefined;
        if (needsFund && fundId === undefined) {
            setError("fund_id", {
                message: t("invoice.bulk_pay.fund.errors.required"),
            });
            return;
        }
        submittedIds.current = invoiceIds;
        submitBulkPay({
            ...data,
            invoice_ids: invoiceIds,
            fund_id: fundId,
            use_wallet: fromWallet > 0,
            payment_sms: data.payment_sms !== false,
        });
    };

    const renderInvoiceRow = (item: InvoiceDueItem, indent: boolean) => {
        const due = item.after_discount_amount - item.amount_paid;
        const discountValue = item.discount + item.line_total_discount;
        return (
                <div
                    key={item.uuid}
                    className={cn("flex items-center gap-3 py-2 pr-3 hover:bg-muted/30", indent ? "border-t border-dashed pl-9" : "px-3")}
                >
                    <Checkbox
                        checked={selectedIds.includes(
                            item.uuid,
                        )}
                        onCheckedChange={(checked) =>
                            toggleInvoice(
                                item.uuid,
                                checked === true,
                            )
                        }
                    />
                    <button
                        type="button"
                        className="flex-1 min-w-0 text-left"
                        onClick={() =>
                            toggleInvoice(
                                item.uuid,
                                !selectedIds.includes(
                                    item.uuid,
                                ),
                            )
                        }
                    >
                        <p className="text-sm truncate font-medium">
                            {item.trackID}
                            {item.invoice_type?.name
                                ? ` - ${item.invoice_type.name}`
                                : null}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                            {t(
                                "invoice.bulk_pay.row.discount",
                            )}
                            : ৳
                            {formatMoney(discountValue)}{" "}
                            • {t("invoice.bulk_pay.row.paid")}
                            : ৳
                            {formatMoney(
                                item.amount_paid,
                            )}
                        </p>
                    </button>
                    <span className="text-sm font-medium text-destructive whitespace-nowrap">
                        ৳{formatMoney(due)}
                    </span>
                    {canDiscount && (
                        <InvoiceDiscountDialog
                            invoice={{
                                uuid: item.uuid,
                                trackID: item.trackID,
                                invoice_type:
                                    item.invoice_type,
                                total_amount:
                                    item.total_amount,
                                discount: item.discount,
                                line_total_discount:
                                    item.line_total_discount,
                                amount_paid:
                                    item.amount_paid,
                                after_discount_amount:
                                    item.after_discount_amount,
                            }}
                            suspendListRefresh
                            onOpenChange={handleDiscountOpenChange}
                            onUpdated={(amount) =>
                                handleDiscountApplied(
                                    item.uuid,
                                    amount,
                                )
                            }
                            trigger={
                                <MyButton
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    className="h-8 w-8"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                    }}
                                    aria-label={t(
                                        "invoice.discount_dialog.title",
                                    )}
                                >
                                    <BadgePercent className="h-4 w-4" />
                                </MyButton>
                            }
                        />
                    )}
                </div>
        );
    };

    // A linked client with nothing due can still collect for its other connections.
    const hasInvoices = invoices.length > 0 || (grouped && (linkedLoading || groups.some((group) => group.uuids.length > 0)));
    const touchedGroups = groups.filter((group) => group.uuids.some((uuid) => selectedIds.includes(uuid)));

    return (
        <>
            <MyDialog
                open={open}
                onOpenChange={handleOpenChange}
                title="invoice.bulk_pay.title"
                size="xl"
                loading={isPending}
                footer={({ close, loading }) =>
                    hasInvoices ? (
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
                                action="save"
                                variant="default"
                                size="default"
                                onClick={handleSubmit((data) => onSubmit(data as BulkInvoicePayInput))}
                                loading={loading}
                                disabled={submitBlocked}
                                title={t("invoice.bulk_pay.submit")}
                            />
                        </>
                    ) : (
                        <MyButton
                            action="cancel"
                            variant="outline"
                            size="default"
                            onClick={close}
                            title={t("common.cancel")}
                        />
                    )
                }
            >
                {!hasInvoices ? (
                    <div className="flex flex-col items-center gap-3 py-8 text-muted-foreground">
                        <FileText className="h-10 w-10" />
                        <p>{t("invoice.bulk_pay.no_due_invoices")}</p>
                    </div>
                ) : (
                    <Form {...form}>
                        <div className="space-y-4">
                            {/* Invoice list: one client's bills, or the bills of its linked connections by connection */}
                            <div className="rounded-md border">
                                <div className="flex items-center gap-3 border-b px-3 py-2 bg-muted/50">
                                    <Checkbox
                                        checked={
                                            allUuids.length > 0 && selectedIds.length === allUuids.length
                                                ? true
                                                : grouped && selectedIds.length > 0
                                                  ? "indeterminate"
                                                  : false
                                        }
                                        onCheckedChange={(checked) =>
                                            toggleAll(checked === true)
                                        }
                                    />
                                    <span className="text-sm font-medium">
                                        {t(grouped ? "invoice.bulk_pay.linked.select_all" : "invoice.bulk_pay.select_all")}
                                    </span>
                                    {grouped && (
                                        <span className="ml-auto text-xs text-muted-foreground">
                                            {t("invoice.bulk_pay.linked.connection_count", {
                                                selected: touchedGroups.length,
                                                total: groups.filter((group) => group.uuids.length > 0).length,
                                            })}
                                        </span>
                                    )}
                                </div>
                                {grouped ? (
                                    <div
                                        className={cn(needsLinked ? LINKED_LIST_HEIGHT : LINKED_LIST_MAX_HEIGHT, "divide-y overflow-y-auto")}
                                        data-testid="bulk-pay-groups"
                                    >
                                        {groups.map((group) => {
                                            const bills = invoices.filter((item) => group.uuids.includes(item.uuid));
                                            const tickedCount = bills.filter((item) => selectedIds.includes(item.uuid)).length;
                                            const groupDue =
                                                bills.reduce(
                                                    (sum, item) => sum + Math.round((item.after_discount_amount - item.amount_paid) * 100),
                                                    0,
                                                ) / 100;
                                            const none = bills.length === 0;
                                            const boxId = `bulk-pay-group-${group.key}`;
                                            return (
                                                <div key={group.key}>
                                                    <div className="flex items-center gap-3 bg-muted/30 px-3 py-2">
                                                        <Checkbox
                                                            id={boxId}
                                                            disabled={none}
                                                            checked={
                                                                none
                                                                    ? false
                                                                    : tickedCount === bills.length
                                                                      ? true
                                                                      : tickedCount > 0
                                                                        ? "indeterminate"
                                                                        : false
                                                            }
                                                            onCheckedChange={(checked) =>
                                                                toggleGroup(group.uuids, checked === true)
                                                            }
                                                        />
                                                        <label htmlFor={boxId} className={cn("min-w-0 flex-1", !none && "cursor-pointer")}>
                                                            <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold">
                                                                {group.name}
                                                                {group.identity && (
                                                                    <span className="font-mono text-xs font-normal text-muted-foreground">
                                                                        {group.identity}
                                                                    </span>
                                                                )}
                                                                {group.own && (
                                                                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                                                                        {t("invoice.bulk_pay.linked.this_client")}
                                                                    </span>
                                                                )}
                                                            </p>
                                                            {(group.details || group.wallet > 0) && (
                                                                <p className="truncate text-xs text-muted-foreground">
                                                                    {[
                                                                        group.details,
                                                                        group.wallet > 0
                                                                            ? t("invoice.bulk_pay.linked.advance", {
                                                                                  amount: formatMoney(group.wallet),
                                                                              })
                                                                            : "",
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(" · ")}
                                                                </p>
                                                            )}
                                                        </label>
                                                        <span
                                                            className={cn(
                                                                "whitespace-nowrap text-sm font-semibold",
                                                                none ? "text-muted-foreground" : "text-destructive",
                                                            )}
                                                        >
                                                            {none ? t("invoice.bulk_pay.linked.no_due") : `৳${formatMoney(groupDue)}`}
                                                        </span>
                                                    </div>
                                                    {bills.map((item) => renderInvoiceRow(item, true))}
                                                </div>
                                            );
                                        })}
                                        {linkedLoading && (
                                            <div className="space-y-2 px-3 py-3" aria-busy="true" data-testid="bulk-pay-linked-loading">
                                                <Skeleton className="h-9 w-full" />
                                                <Skeleton className="h-9 w-full" />
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="max-h-48 overflow-y-auto divide-y">
                                        {invoices.map((item) => renderInvoiceRow(item, false))}
                                    </div>
                                )}
                            </div>

                            {grouped && (
                                <p className="-mt-2 min-h-4 text-xs text-muted-foreground" aria-live="polite">
                                    {touchedGroups.length > 1 &&
                                        t("invoice.bulk_pay.linked.receipt_note", { count: touchedGroups.length })}
                                </p>
                            )}

                            {/* Totals */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                                <div className="rounded-md bg-muted/50 p-2 text-center">
                                    <p className="text-muted-foreground text-xs">
                                        {t("invoice.bulk_pay.total_amount")}
                                    </p>
                                    <p className="font-semibold">
                                        ৳{formatMoney(totals.amount)}
                                    </p>
                                </div>
                                <div className="rounded-md bg-muted/50 p-2 text-center">
                                    <p className="text-muted-foreground text-xs">
                                        {t("invoice.bulk_pay.total_discount")}
                                    </p>
                                    <p className="font-semibold">
                                        ৳{formatMoney(totals.discount)}
                                    </p>
                                </div>
                                <div className="rounded-md bg-muted/50 p-2 text-center">
                                    <p className="text-muted-foreground text-xs">
                                        {t("invoice.bulk_pay.total_paid")}
                                    </p>
                                    <p className="font-semibold">
                                        ৳{formatMoney(totals.paid)}
                                    </p>
                                </div>
                                <div className="rounded-md bg-destructive/10 p-2 text-center">
                                    <p className="text-muted-foreground text-xs">
                                        {t("invoice.bulk_pay.total_due")}
                                    </p>
                                    <p className="font-bold text-destructive">
                                        ৳{formatMoney(totals.due)}
                                    </p>
                                </div>
                            </div>

                            {/* Advance in the wallet. The balance is known when the dialog opens, so this row never appears late. */}
                            {showWalletRow && (
                                <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                                    <CheckboxField
                                        name="use_wallet"
                                        single
                                        label={{
                                            labelText: t(
                                                grouped ? "invoice.bulk_pay.linked.use_advance" : "invoice.bulk_pay.use_wallet.label",
                                                { amount: formatMoney(walletOffered) },
                                            ),
                                        }}
                                    />
                                    <p className="text-sm text-muted-foreground" aria-live="polite">
                                        {t("invoice.bulk_pay.use_wallet.summary", {
                                            wallet: formatMoney(fromWallet),
                                            cash: formatMoney(cashDue),
                                        })}
                                    </p>
                                </div>
                            )}

                            {/* Form fields */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="flex flex-col gap-2">
                                    <SelectDropdown
                                        name="fund_id"
                                        label={{
                                            labelText: t(
                                                "invoice.bulk_pay.fund.label",
                                            ),
                                            mandatory: needsFund,
                                        }}
                                        placeholder={t(
                                            "invoice.bulk_pay.fund.placeholder",
                                        )}
                                        api={INVOICE_PAYMENT_FUNDS_API}
                                        isDisabled={lockFund}
                                        isClearable={!lockFund}
                                        selectedHint={fundBalanceHint}
                                    />
                                    {showUnassignedWarning && (
                                        <p role="alert" className="text-sm text-destructive">
                                            {t("invoice.bulk_pay.fund.errors.unassigned")}
                                        </p>
                                    )}
                                </div>
                                <DatePicker
                                    name="payment_date"
                                    label={{
                                        labelText: t(
                                            "invoice.bulk_pay.payment_date.label",
                                        ),
                                    }}
                                    placeholder={t(
                                        "invoice.bulk_pay.payment_date.placeholder",
                                    )}
                                    mode="single"
                                    disabled={!canChangePaymentDate}
                                />
                                {/* Status, and with it the tick for the "payment received" SMS. Half the dialog is too
                                    narrow for both on one line, so the tick has its own line in the same cell. */}
                                <div className="flex flex-col gap-3">
                                    <RadioField
                                        name="status"
                                        label={{
                                            labelText: t(
                                                "invoice.bulk_pay.status.label",
                                            ),
                                        }}
                                        options={[
                                            {
                                                label: t("common.paid"),
                                                value: "paid",
                                            },
                                            {
                                                label: t("payment.partial_paid"),
                                                value: "partial",
                                            },
                                        ]}
                                        defaultValue="paid"
                                        direction="row"
                                    />
                                    {paymentSmsOn && (
                                        <CheckboxField
                                            name="payment_sms"
                                            single
                                            label={{ labelText: "invoice.bulk_pay.payment_sms.label" }}
                                        />
                                    )}
                                </div>
                                {status === "partial" && (
                                    <div className="flex flex-col gap-2">
                                        <InputField
                                            name="partial_amount"
                                            label={{
                                                labelText: t(
                                                    "invoice.bulk_pay.partial_amount.label",
                                                ),
                                            }}
                                            placeholder={t(
                                                "invoice.bulk_pay.partial_amount.placeholder",
                                            )}
                                            type="number"
                                        />
                                        {partialAboveDue && (
                                            <p role="alert" className="text-sm text-destructive">
                                                {t("invoice.bulk_pay.partial_amount.errors.max")}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                            <TextareaField
                                name="note"
                                label={{
                                    labelText: t("invoice.bulk_pay.note.label"),
                                }}
                                placeholder={t(
                                    "invoice.bulk_pay.note.placeholder",
                                )}
                                rows={2}
                            />
                        </div>
                    </Form>
                )}
            </MyDialog>
            <InvoicePrintDialog
                invoices={paidInvoices}
                open={printOpen}
                onOpenChange={handlePrintOpenChange}
            />
        </>
    );
};

export default BulkInvoicePayDialog;
