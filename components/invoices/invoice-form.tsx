"use client";

import { FC, ReactNode, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useFormContext, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormBuilder from "@/components/form-wrapper/form-builder";
import { FormFieldConfig } from "@/components/form-wrapper/form-builder-type";
import InvoiceTotals from "@/components/invoices/invoice-totals";
import { cn } from "@/lib/utils";
import InvoiceFormFieldSchema, { defaultInvoiceLine } from "@/components/invoices/invoice-form-schema";
import { paymentFundAccess, type PaymentFundAccess } from "@/components/invoices/payment-fund-access";
import { usePermissions, useProfile } from "@/context/app-provider";
import { InvoiceFormSchema, InvoiceFormState } from "@/components/invoices/invoice-type";
import CheckboxField from "@/components/form/checkbox-field";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { calculateInvoiceTotals, formatMoney, toNumber } from "@/lib/helper/helper";

type InvoiceFormProps = {
    mode?: "create" | "edit";
    data?: Record<string, unknown>;
    /** Numeric client id. When set, the client dropdown is hidden and the form renders for a dialog. */
    clientId?: number;
    /**
     * The advance this client holds in the wallet, when the caller already has it (the
     * dialog). Left out, the form looks it up for the client chosen in the dropdown.
     */
    walletBalance?: number | null;
    onClose?: () => void;
    onSuccess?: () => void;
};

type ContentProps = {
    formSchema: FormFieldConfig[];
    renderField: (field: FormFieldConfig) => ReactNode;
    mode: string;
    hideClient?: boolean;
    embedded?: boolean;
    fundAccess: PaymentFundAccess;
    /** Company staff making a new invoice may adjust it with the client's advance. */
    canUseWallet?: boolean;
    walletBalance?: number | null;
};

/** `GET /dropdown-clients?id=`: one client with the advance it holds. */
type ClientWalletLookup = { wallet_balance?: number | string | null };

/**
 * "Use the advance in the wallet" for a new invoice. Ticked by default: what the
 * wallet can cover (whole taka) is taken off the bill, the rest is left to pay.
 */
const InvoiceWalletOption: FC<{ available: number }> = ({ available }) => {
    const { t } = useTranslation();
    const { control } = useFormContext<InvoiceFormState>();
    const lines = useWatch({ control, name: "lines" }) ?? [];
    const discount = useWatch({ control, name: "discount" });
    const useWallet = useWatch({ control, name: "use_wallet" }) !== false;
    const payable = Math.max(calculateInvoiceTotals(lines, discount).after_discount_amount, 0);
    const adjusted = useWallet ? Math.min(available, Math.floor(payable)) : 0;

    return (
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <CheckboxField
                name="use_wallet"
                single
                label={{ labelText: t("invoice.use_wallet.label", { amount: formatMoney(available) }) }}
            />
            <p className="text-sm text-muted-foreground" aria-live="polite">
                {t("invoice.use_wallet.summary", {
                    wallet: formatMoney(adjusted),
                    rest: formatMoney(payable - adjusted),
                })}
            </p>
        </div>
    );
};

const defaultValues: Record<string, unknown> = {
    invoice_type_id: null,
    bill_to_type: "client",
    bill_to_id: null,
    client_id: null,
    discount: 0,
    status: "due",
    partial_amount: 0,
    fund_id: null,
    payment_date: undefined,
    confirmation_sms: 0,
    note: "",
    lines: [{ ...defaultInvoiceLine }],
    use_wallet: true,
};

const InvoiceFormContent: FC<ContentProps> = ({
    formSchema,
    renderField,
    mode,
    hideClient = false,
    embedded = false,
    fundAccess,
    canUseWallet = false,
    walletBalance,
}) => {
    const { t } = useTranslation();
    const { watch, setValue } = useFormContext<InvoiceFormState>();

    const status = watch("status");
    const fundId = watch("fund_id");
    const forReseller = watch("bill_to_type") === "reseller";
    const chosenClientId = toNumber(watch("client_id"));
    const walletOffered = canUseWallet && mode === "create" && !forReseller;
    // The dialog already knows its client's advance; the full page asks for the chosen client's.
    const { data: walletLookup } = useApiQuery<ApiResponse<ClientWalletLookup | null>>({
        queryKey: ["clients", "invoice-wallet", chosenClientId],
        url: "dropdown-clients",
        params: { id: chosenClientId },
        pagination: false,
        enabled: walletOffered && walletBalance === undefined && chosenClientId > 0,
        staleTime: 60 * 1000,
    });
    // Whole taka only, as the API takes it.
    const walletAvailable = walletOffered && chosenClientId > 0
        ? Math.floor(Math.max(toNumber(walletBalance ?? walletLookup?.data?.wallet_balance), 0))
        : 0;
    // The dialog knows the balance before the form mounts. On the full page it arrives
    // after a client is chosen, so the row keeps its room and nothing below it moves.
    const walletRow = walletOffered && (walletAvailable > 0 || !embedded);
    // The payer is chosen when the invoice is made, on the full page only: the
    // dialog is opened for one client, and a saved invoice keeps its payer.
    const canChoosePayer = mode === "create" && !hideClient;
    const paying = status === "paid" || status === "partial_paid";
    const { assignedFundId, lockFund, showUnassignedWarning } = fundAccess;

    // Paying a new invoice: start on the user's own fund; keep it there when locked.
    useEffect(() => {
        if (mode !== "create" || !paying || assignedFundId == null) return;
        if (lockFund ? fundId !== assignedFundId : !fundId) {
            setValue("fund_id", assignedFundId, { shouldDirty: false });
        }
    }, [mode, paying, assignedFundId, lockFund, fundId, setValue]);

    const fieldMap = useMemo(() => {
        const map = new Map<string, FormFieldConfig>();
        for (const f of formSchema) map.set(f.name, f);
        return map;
    }, [formSchema]);

    const field = (name: string) => {
        const config = fieldMap.get(name);
        return config ? renderField(config) : null;
    };

    // Set today's date on create mode after hydration to avoid SSR mismatch
    useEffect(() => {
        if (mode !== "create") return;
        const now = new Date();
        if (!watch("create_date")) setValue("create_date", now);
        if (!watch("due_date")) setValue("due_date", now);
    }, [mode, watch, setValue]);

    // Map API status "partial" → form status "partial_paid" on edit hydration
    useEffect(() => {
        const rawStatus = status as string;
        if (rawStatus === "partial") {
            setValue("status", "partial_paid", { shouldDirty: false });
        }
    }, [status, setValue]);

    return (
        <div className="space-y-4">
            <div className={cn("space-y-4", !embedded && "rounded-md border p-4 sm:p-5")}>
                <div
                    className={cn(
                        "grid grid-cols-1 md:grid-cols-2 gap-4",
                        embedded ? "lg:grid-cols-3" : "xl:grid-cols-3",
                    )}
                >
                    {field("create_date")}
                    {field("due_date")}
                    {field("invoice_type_id")}
                    {canChoosePayer && field("bill_to_type")}
                    {forReseller ? field("bill_to_id") : !hideClient && field("client_id")}
                    {field("discount")}
                    {field("status")}
                    {status === "partial_paid" && field("partial_amount")}
                    {paying && (
                        <>
                            <div className="flex flex-col gap-2">
                                {field("fund_id")}
                                {showUnassignedWarning && (
                                    <p role="alert" className="text-sm text-destructive">
                                        {t("invoice.bulk_pay.fund.errors.unassigned")}
                                    </p>
                                )}
                            </div>
                            {field("payment_date")}
                        </>
                    )}
                </div>

                {walletRow && (
                    <div className="min-h-12 sm:min-h-6">
                        {walletAvailable > 0 && <InvoiceWalletOption available={walletAvailable} />}
                    </div>
                )}

                {field("lines")}

                <div className={cn("grid grid-cols-1 gap-4", embedded ? "lg:grid-cols-3" : "xl:grid-cols-3")}>
                    <div className={embedded ? "lg:col-span-2" : "xl:col-span-2"}>
                        {/* A reseller invoice sends no client SMS. The row keeps its height so the note does not jump. */}
                        <div className={cn(forReseller && "invisible")} aria-hidden={forReseller || undefined}>
                            {field("confirmation_sms")}
                        </div>
                        <div className="mt-4">{field("note")}</div>
                    </div>
                    <InvoiceTotals />
                </div>
            </div>
        </div>
    );
};

const InvoiceForm: FC<InvoiceFormProps> = ({
    mode = "create",
    data,
    clientId,
    walletBalance,
    onClose,
    onSuccess,
}) => {
    const router = useRouter();
    const { hasPermission } = usePermissions();
    const { profile } = useProfile();
    const fundAccess = paymentFundAccess({
        staff: profile.staff,
        canChangeFund: hasPermission("invoices.change-fund"),
        canUseBkashFund: hasPermission("invoices.bkash-fund-access"),
    });
    const formSchema = InvoiceFormFieldSchema({
        fundLocked: fundAccess.lockFund,
        resellerLocked: mode === "edit",
    });
    const embedded = clientId !== undefined;
    // A reseller's staff do not use a client wallet (the API ignores the option for them).
    const canUseWallet = !profile?.reseller;
    const formData = useMemo(() => {
        if (mode === "edit") return data;
        return embedded ? { ...defaultValues, client_id: clientId } : defaultValues;
    }, [mode, data, embedded, clientId]);

    if (embedded) {
        return (
            <FormBuilder
                formSchema={formSchema}
                grids={3}
                data={formData}
                api="/invoices"
                mode={mode}
                schema={InvoiceFormSchema}
                method="POST"
                queryKey="invoices"
                actionButtonClass="justify-end"
                onClose={onClose}
                onSuccess={onSuccess}
            >
                {(renderField) => (
                    <InvoiceFormContent
                        formSchema={formSchema}
                        renderField={renderField}
                        mode={mode}
                        hideClient
                        embedded
                        fundAccess={fundAccess}
                        canUseWallet={canUseWallet}
                        walletBalance={walletBalance ?? 0}
                    />
                )}
            </FormBuilder>
        );
    }

    return (
        <div className="w-full xl:w-4/5 mx-auto flex flex-col flex-1 min-h-0">
            <div className="mr-3">
                <FormBuilder
                    formSchema={formSchema}
                    grids={3}
                    data={formData}
                    api="/invoices"
                    mode={mode}
                    schema={InvoiceFormSchema}
                    method="POST"
                    queryKey="invoices"
                    fullPage
                    actionButtonClass="justify-end"
                    onClose={() => router.push("/invoices")}
                >
                    {(renderField) => (
                        <InvoiceFormContent
                            formSchema={formSchema}
                            renderField={renderField}
                            mode={mode}
                            fundAccess={fundAccess}
                            canUseWallet={canUseWallet}
                        />
                    )}
                </FormBuilder>
            </div>
        </div>
    );
};

export default InvoiceForm;
