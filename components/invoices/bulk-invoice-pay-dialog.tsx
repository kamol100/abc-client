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
import { InvoiceDueItem } from "@/components/clients/client-type";
import {
    BulkInvoicePayFormInput,
    BulkInvoicePayInput,
    BulkInvoicePaySchema,
    InvoiceDetail,
    toPaidInvoices,
} from "@/components/invoices/invoice-type";
import { BadgePercent, FileText } from "lucide-react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions, useProfile } from "@/context/app-provider";
import InvoiceDiscountDialog from "@/components/invoices/invoice-discount-dialog";
import InvoicePrintDialog from "@/components/invoices/invoice-print-dialog";
import { INVOICE_PAYMENT_FUNDS_API, paymentFundAccess } from "@/components/invoices/payment-fund-access";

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
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

const BulkInvoicePayDialog: FC<BulkInvoicePayDialogProps> = ({
    invoiceDue,
    walletBalance,
    open,
    onOpenChange,
}) => {
    const { t } = useTranslation();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    // Whole taka only, as the API takes it. A reseller's staff do not use a client wallet.
    const walletAvailable = profile?.reseller ? 0 : Math.floor(Math.max(toNumber(walletBalance), 0));
    const { assignedFundId, lockFund, blockSubmit, showUnassignedWarning } =
        paymentFundAccess({
            staff: profile.staff,
            canChangeFund: hasPermission("invoices.change-fund"),
            canUseBkashFund: hasPermission("invoices.bkash-fund-access"),
        });
    const canDiscount = hasPermission("invoices.apply-discount");
    const canChangePaymentDate = hasPermission("invoices.change-payment-date");
    const [invoices, setInvoices] = useState(invoiceDue);
    const discountLock = useRef(false);
    const discountApplied = useRef(false);
    const discountLockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const wasOpen = useRef(false);
    const allUuids = useMemo(() => invoices.map((item) => item.uuid), [invoices]);
    const [selectedIds, setSelectedIds] = useState<string[]>(allUuids);
    const [paidInvoices, setPaidInvoices] = useState<InvoiceDetail[]>([]);
    const [printOpen, setPrintOpen] = useState(false);
    // The invoices the last payment was sent for. The receipt prints only these.
    const submittedIds = useRef<string[]>([]);

    const form = useForm<BulkInvoicePayFormInput>({
        resolver: zodResolver(BulkInvoicePaySchema),
        defaultValues: bulkPayDefaults(allUuids, assignedFundId),
    });

    const { handleSubmit, watch, setValue, setError, reset } = form;
    const status = watch("status");

    // A client list reuses the dialog of a row for whichever client the row shows next
    // (after a search, a page change or a refresh). Every open starts from this client's
    // invoices only, so nothing chosen for an earlier client is paid or printed with it.
    useEffect(() => {
        if (open && !wasOpen.current) {
            const uuids = invoiceDue.map((item) => item.uuid);
            setInvoices(invoiceDue);
            setSelectedIds(uuids);
            reset(bulkPayDefaults(uuids, assignedFundId));
            discountApplied.current = false;
        }
        wasOpen.current = open;
    }, [open, invoiceDue, reset, assignedFundId]);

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

    const toggleAll = useCallback(
        (checked: boolean) => {
            const next = checked ? allUuids : [];
            setSelectedIds(next);
            setValue("invoice_ids", next);
        },
        [allUuids, setValue],
    );

    const totals = useMemo(() => {
        const selected = invoices.filter((item) => selectedIds.includes(item.uuid));
        return {
            amount: selected.reduce((sum, i) => sum + i.total_amount, 0),
            discount: selected.reduce(
                (sum, i) => sum + i.discount + i.line_total_discount,
                0,
            ),
            paid: selected.reduce((sum, i) => sum + i.amount_paid, 0),
            due: selected.reduce(
                (sum, i) => sum + (i.after_discount_amount - i.amount_paid),
                0,
            ),
        };
    }, [invoices, selectedIds]);

    // The advance goes first; money is collected only for what is left.
    const useWallet = walletAvailable > 0 && watch("use_wallet") !== false;
    const fromWallet = useWallet ? Math.min(walletAvailable, Math.floor(totals.due)) : 0;
    const cashDue = Math.max(totals.due - fromWallet, 0);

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
        setInvoices((current) =>
            current.map((item) =>
                item.uuid === uuid ? applyInvoiceDiscount(item, amount) : item,
            ),
        );
    }, []);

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
        setPrintOpen(nextOpen);
        if (!nextOpen) refreshLists();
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
        submitBulkPay({ ...data, invoice_ids: invoiceIds, fund_id: fundId, use_wallet: fromWallet > 0 });
    };

    const hasInvoices = invoices.length > 0;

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
                            {/* Invoice list */}
                            <div className="rounded-md border">
                                <div className="flex items-center gap-3 border-b px-3 py-2 bg-muted/50">
                                    <Checkbox
                                        checked={
                                            selectedIds.length === allUuids.length
                                        }
                                        onCheckedChange={(checked) =>
                                            toggleAll(checked === true)
                                        }
                                    />
                                    <span className="text-sm font-medium">
                                        {t("invoice.bulk_pay.select_all")}
                                    </span>
                                </div>
                                <div className="max-h-48 overflow-y-auto divide-y">
                                    {invoices.map((item) => {
                                        const due =
                                            item.after_discount_amount -
                                            item.amount_paid;
                                        const discountValue =
                                            item.discount + item.line_total_discount;
                                        return (
                                            <div
                                                key={item.uuid}
                                                className="flex items-center gap-3 px-3 py-2 hover:bg-muted/30"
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
                                    })}
                                </div>
                            </div>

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
                            {walletAvailable > 0 && (
                                <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                                    <CheckboxField
                                        name="use_wallet"
                                        single
                                        label={{
                                            labelText: t("invoice.bulk_pay.use_wallet.label", {
                                                amount: formatMoney(walletAvailable),
                                            }),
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
