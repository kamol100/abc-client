"use client";

import { FC, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { FileCheck2, SearchIcon, TriangleAlert } from "lucide-react";
import { MyDialog } from "@/components/my-dialog";
import MyButton from "@/components/my-button";
import { MISSING_INVOICES_KEY } from "@/components/invoices/missing-invoice-button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";

export type MissingInvoiceMode = "full_month" | "rest_of_month";

export type MissingInvoiceClient = {
    uuid: string;
    name: string;
    client_id: string | null;
    phone: string | null;
    pppoe_username: string | null;
    invoice_day: number;
    /** "auto", "manual" or "no_invoice_this_month". */
    billing_type: string | null;
    /** Auto billing and the invoice day is still to come: the daily run bills this client again. */
    billed_again_later: boolean;
    package_name: string | null;
    package_price: number;
    discount: number;
    full_month_amount: number;
    rest_of_month_amount: number;
};

type MissingInvoiceList = {
    /** "2026-11" */
    month: string;
    /** Billing days left in the 30-day month; 0 on day 30 and 31. */
    remaining_days: number;
    /** The company's "SMS after auto invoice" setting. When off, no invoice-due SMS is sent. */
    due_sms_enabled: boolean;
    clients: MissingInvoiceClient[];
};

type MissingInvoiceResult = { queued: number; skipped: number };
type MissingInvoicePayload = { client_ids: string[]; mode: MissingInvoiceMode; sms_client_ids: string[] };

type ClientFilter = "all" | "auto" | "manual" | "attention";

const SKELETON_ROWS = 6;
const FILTERS: ClientFilter[] = ["all", "auto", "manual", "attention"];
const MODES: MissingInvoiceMode[] = ["full_month", "rest_of_month"];

const BILLING_TYPE_LABELS: Record<string, string> = {
    auto: "common.auto",
    manual: "common.manual",
    no_invoice_this_month: "common.no_invoice_this_month",
};

// Mobile: client and amount. From sm: client, package, invoice day, amount.
const ROW_GRID = "grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-3 sm:grid-cols-[minmax(0,1fr)_8rem_5rem_6rem]";
// The SMS column sits outside the row's label, so ticking it never toggles the client.
const SMS_CELL = "flex w-12 shrink-0 justify-center";

/** No price, or auto billing bills the client again later this month. */
const needsAttention = (client: MissingInvoiceClient) =>
    toNumber(client.package_price) <= 0 || client.billed_again_later;

function matchesFilter(client: MissingInvoiceClient, filter: ClientFilter): boolean {
    if (filter === "all") return true;
    if (filter === "attention") return needsAttention(client);
    return client.billing_type === filter;
}

function matchesSearch(client: MissingInvoiceClient, search: string): boolean {
    if (!search) return true;
    return [client.name, client.client_id, client.phone, client.pppoe_username]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
}

function monthLabel(month: string | undefined, language: string): string {
    if (!month) return "";
    const date = new Date(`${month}-01T00:00:00`);
    if (Number.isNaN(date.getTime())) return month;
    return new Intl.DateTimeFormat(language, { month: "long", year: "numeric" }).format(date);
}

interface MissingInvoiceDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

const MissingInvoiceDialog: FC<MissingInvoiceDialogProps> = ({ open, onOpenChange }) => {
    const { t, i18n } = useTranslation();
    const queryClient = useQueryClient();
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [smsIds, setSmsIds] = useState<string[]>([]);
    const [mode, setMode] = useState<MissingInvoiceMode>("full_month");
    const [filter, setFilter] = useState<ClientFilter>("all");
    const [search, setSearch] = useState("");

    const { data, isLoading, isError } = useApiQuery<ApiResponse<MissingInvoiceList>>({
        queryKey: [MISSING_INVOICES_KEY],
        url: "invoices/missing",
        pagination: false,
        enabled: open,
        // The list changes as invoices are made, so every open reads it again.
        staleTime: 0,
        gcTime: 0,
    });

    const clients = useMemo(() => data?.data?.clients ?? [], [data]);
    const remainingDays = toNumber(data?.data?.remaining_days);
    const month = monthLabel(data?.data?.month, i18n.language);
    const searchTerm = search.trim().toLowerCase();
    const visible = useMemo(
        () => clients.filter((client) => matchesFilter(client, filter) && matchesSearch(client, searchTerm)),
        [clients, filter, searchTerm],
    );
    const filterCounts = useMemo(
        () =>
            Object.fromEntries(
                FILTERS.map((key) => [key, clients.filter((client) => matchesFilter(client, key)).length]),
            ) as Record<ClientFilter, number>,
        [clients],
    );
    // A client that left the list (billed meanwhile) drops out of the selection.
    const selected = useMemo(
        () => clients.filter((client) => selectedIds.includes(client.uuid)),
        [clients, selectedIds],
    );
    // "Select all" works on the clients the search and filter show.
    const allVisibleSelected = visible.length > 0 && visible.every((client) => selectedIds.includes(client.uuid));
    const dueSmsEnabled = data?.data?.due_sms_enabled === true;
    // The SMS needs the company setting and a phone number on the client.
    const canSms = (client: MissingInvoiceClient) => dueSmsEnabled && Boolean(client.phone);
    const smsCapable = selected.filter(canSms);
    const smsClients = smsCapable.filter((client) => smsIds.includes(client.uuid));
    const allSms = smsCapable.length > 0 && smsClients.length === smsCapable.length;
    const canBillRest = remainingDays > 0;
    const activeMode: MissingInvoiceMode = canBillRest ? mode : "full_month";

    const totals = useMemo(
        () => ({
            full_month: selected.reduce((sum, client) => sum + toNumber(client.full_month_amount), 0),
            rest_of_month: selected.reduce((sum, client) => sum + toNumber(client.rest_of_month_amount), 0),
        }),
        [selected],
    );

    const { mutate: createInvoices, isPending } = useApiMutation<MissingInvoiceResult, MissingInvoicePayload>({
        url: "invoices/missing",
        method: "POST",
        onSuccess: (result) => {
            const queued = toNumber(result?.queued);
            const skipped = toNumber(result?.skipped);
            if (queued > 0) toast.success(t("invoice.missing.success", { count: queued }));
            if (skipped > 0) toast.info(t("invoice.missing.skipped", { count: skipped }));
            setSelectedIds([]);
            setSmsIds([]);
            setMode("full_month");
            onOpenChange(false);
            [MISSING_INVOICES_KEY, "invoices", "clients"].forEach((key) =>
                queryClient.invalidateQueries({ queryKey: [key] }),
            );
        },
    });

    const toggleClient = (uuid: string, checked: boolean) => {
        setSelectedIds((current) =>
            checked ? [...current.filter((id) => id !== uuid), uuid] : current.filter((id) => id !== uuid),
        );
        // A client that is not billed gets no SMS.
        if (!checked) setSmsIds((current) => current.filter((id) => id !== uuid));
    };

    const toggleVisible = (checked: boolean) => {
        const ids = visible.map((client) => client.uuid);
        setSelectedIds((current) => {
            const others = current.filter((id) => !ids.includes(id));
            return checked ? [...others, ...ids] : others;
        });
        if (!checked) setSmsIds((current) => current.filter((id) => !ids.includes(id)));
    };

    const toggleSms = (uuid: string, checked: boolean) => {
        setSmsIds((current) =>
            checked ? [...current.filter((id) => id !== uuid), uuid] : current.filter((id) => id !== uuid),
        );
        // Asking for the SMS also selects the client for billing.
        if (checked) setSelectedIds((current) => (current.includes(uuid) ? current : [...current, uuid]));
    };

    const toggleAllSms = (checked: boolean) => {
        const ids = smsCapable.map((client) => client.uuid);
        setSmsIds((current) => {
            const others = current.filter((id) => !ids.includes(id));
            return checked ? [...others, ...ids] : others;
        });
    };

    const submit = () =>
        createInvoices({
            client_ids: selected.map((client) => client.uuid),
            mode: activeMode,
            sms_client_ids: smsClients.map((client) => client.uuid),
        });

    const modeHint =
        activeMode === "rest_of_month"
            ? t("invoice.missing.mode.rest_of_month.hint", { days: remainingDays })
            : canBillRest
              ? t("invoice.missing.mode.full_month.hint")
              : t("invoice.missing.mode.rest_of_month.unavailable");

    return (
        <MyDialog
            open={open}
            onOpenChange={onOpenChange}
            title="invoice.missing.title"
            size="4xl"
            loading={isPending}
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
                        action="create"
                        variant="default"
                        size="default"
                        loading={loading}
                        onClick={submit}
                        disabled={selected.length === 0}
                        title={t("invoice.missing.create", {
                            count: selected.length,
                            amount: formatMoney(totals[activeMode]),
                        })}
                    />
                </>
            )}
        >
            <div className="space-y-3">
                <div className="space-y-1">
                    {/* One line is reserved so the list does not move when the month arrives. */}
                    <p className="min-h-5 text-sm text-muted-foreground">
                        {month ? t("invoice.missing.description", { month, count: clients.length }) : ""}
                    </p>
                    {/* Reserved too, so the list does not move when the setting arrives. */}
                    <p className="min-h-4 text-xs text-muted-foreground">
                        {data && !dueSmsEnabled ? t("invoice.missing.sms_off") : ""}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-0 flex-1 basis-56">
                        <SearchIcon
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden
                        />
                        <Input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder={t("invoice.missing.search")}
                            aria-label={t("invoice.missing.search")}
                            className="pl-9"
                        />
                    </div>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("invoice.missing.filter.label")}>
                        {FILTERS.map((key) => (
                            <MyButton
                                key={key}
                                type="button"
                                variant={filter === key ? "default" : "outline"}
                                size="sm"
                                aria-pressed={filter === key}
                                onClick={() => setFilter(key)}
                                className="rounded-full"
                            >
                                {key === "attention" && filterCounts.attention > 0 && (
                                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                                )}
                                {t(`invoice.missing.filter.${key}`)}
                                <span className="tabular-nums opacity-80">{filterCounts[key]}</span>
                            </MyButton>
                        ))}
                    </div>
                </div>

                <div className="rounded-md border">
                    <div className="flex items-center gap-3 border-b bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground">
                        <label className="flex min-w-0 flex-1 items-center gap-3">
                            <Checkbox
                                checked={allVisibleSelected}
                                disabled={visible.length === 0}
                                onCheckedChange={(checked) => toggleVisible(checked === true)}
                                aria-label={t("invoice.missing.select_all")}
                            />
                            <span className={ROW_GRID}>
                                <span className="truncate">
                                    {t("invoice.missing.selected", { selected: selected.length, total: clients.length })}
                                </span>
                                <span className="hidden sm:block">{t("invoice.missing.column.package")}</span>
                                <span className="hidden text-right sm:block">{t("invoice.missing.column.invoice_day")}</span>
                                <span className="text-right">{t("invoice.missing.column.amount")}</span>
                            </span>
                        </label>
                        <label className={cn(SMS_CELL, "items-center gap-1.5")}>
                            <Checkbox
                                className="h-3.5 w-3.5"
                                checked={allSms}
                                disabled={smsCapable.length === 0}
                                onCheckedChange={(checked) => toggleAllSms(checked === true)}
                                aria-label={t("invoice.missing.sms_selected")}
                            />
                            <span>{t("invoice.missing.column.sms")}</span>
                        </label>
                    </div>

                    {/* Fixed height: loading, empty, filtered and loaded lists take the same room. */}
                    <div className="h-[22rem] divide-y overflow-y-auto">
                        {isLoading ? (
                            Array.from({ length: SKELETON_ROWS }, (_, index) => (
                                <div key={index} className="flex items-center gap-3 px-3 py-2.5" aria-hidden>
                                    <Skeleton className="h-4 w-4 shrink-0" />
                                    <div className="min-w-0 flex-1 space-y-1.5">
                                        <Skeleton className="h-4 w-40" />
                                        <Skeleton className="h-3 w-56" />
                                    </div>
                                    <Skeleton className="h-4 w-14 shrink-0" />
                                    <Skeleton className="mx-4 h-4 w-4 shrink-0" />
                                </div>
                            ))
                        ) : visible.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center gap-3 px-3 text-center text-muted-foreground">
                                <FileCheck2 className="h-10 w-10" aria-hidden />
                                <p className="text-sm">
                                    {t(
                                        isError
                                            ? "common.request_failed"
                                            : clients.length === 0
                                              ? "invoice.missing.empty"
                                              : "invoice.missing.no_match",
                                    )}
                                </p>
                            </div>
                        ) : (
                            visible.map((client) => {
                                const isSelected = selectedIds.includes(client.uuid);
                                const noPrice = toNumber(client.package_price) <= 0;
                                return (
                                    <div
                                        key={client.uuid}
                                        className={cn(
                                            "flex items-start gap-3 px-3 py-2.5 hover:bg-muted/50",
                                            isSelected && "bg-muted/40",
                                        )}
                                    >
                                        <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                                            <Checkbox
                                                className="mt-0.5"
                                                checked={isSelected}
                                                onCheckedChange={(checked) => toggleClient(client.uuid, checked === true)}
                                                aria-label={client.name}
                                            />
                                            <span className={ROW_GRID}>
                                                <span className="min-w-0">
                                                    <span className="flex items-center gap-2">
                                                        <span className="truncate text-sm font-medium">{client.name}</span>
                                                        {client.billing_type && (
                                                            <Badge
                                                                variant="outline"
                                                                className="shrink-0 px-1.5 py-0 font-normal"
                                                            >
                                                                {BILLING_TYPE_LABELS[client.billing_type]
                                                                    ? t(BILLING_TYPE_LABELS[client.billing_type])
                                                                    : client.billing_type}
                                                            </Badge>
                                                        )}
                                                    </span>
                                                    <span className="hidden truncate text-xs text-muted-foreground sm:block">
                                                        {[client.pppoe_username, client.phone].filter(Boolean).join(" · ")}
                                                    </span>
                                                    {/* On a phone the package and invoice day have no column of their own. */}
                                                    <span className="block truncate text-xs text-muted-foreground sm:hidden">
                                                        {[
                                                            client.pppoe_username,
                                                            client.package_name,
                                                            t("invoice.missing.invoice_day", { day: client.invoice_day }),
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" · ")}
                                                    </span>
                                                    {noPrice && (
                                                        <span className="flex items-center gap-1 text-xs text-destructive">
                                                            <TriangleAlert className="h-3 w-3 shrink-0" aria-hidden />
                                                            {t("invoice.missing.no_price")}
                                                        </span>
                                                    )}
                                                    {client.billed_again_later && (
                                                        <span className="flex items-center gap-1 text-xs text-destructive">
                                                            <TriangleAlert className="h-3 w-3 shrink-0" aria-hidden />
                                                            {t("invoice.missing.billed_again_later", {
                                                                day: client.invoice_day,
                                                            })}
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="hidden truncate text-sm text-muted-foreground sm:block">
                                                    {client.package_name ?? "—"}
                                                </span>
                                                <span className="hidden text-right text-sm tabular-nums text-muted-foreground sm:block">
                                                    {client.invoice_day}
                                                </span>
                                                <span
                                                    className={cn(
                                                        "text-right text-sm font-medium tabular-nums",
                                                        noPrice && "text-destructive",
                                                    )}
                                                >
                                                    {formatMoney(client.full_month_amount)}
                                                </span>
                                            </span>
                                        </label>
                                        <span className={cn(SMS_CELL, "pt-0.5")}>
                                            <Checkbox
                                                checked={canSms(client) && smsIds.includes(client.uuid)}
                                                disabled={!canSms(client)}
                                                onCheckedChange={(checked) => toggleSms(client.uuid, checked === true)}
                                                aria-label={`${t("invoice.missing.sms")}: ${client.name}`}
                                            />
                                        </span>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="text-sm font-medium text-muted-foreground">{t("invoice.missing.bill_for")}</span>
                        <RadioGroup
                            value={activeMode}
                            onValueChange={(value) => setMode(value as MissingInvoiceMode)}
                            aria-label={t("invoice.missing.bill_for")}
                            className="flex flex-wrap gap-1 rounded-lg bg-muted p-1"
                        >
                            {MODES.map((value) => {
                                const disabled = value === "rest_of_month" && !canBillRest;
                                return (
                                    <label
                                        key={value}
                                        className={cn(
                                            "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                                            disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                                            activeMode === value && "bg-background font-medium shadow-sm",
                                        )}
                                    >
                                        <RadioGroupItem
                                            value={value}
                                            disabled={disabled}
                                            aria-label={t(`invoice.missing.mode.${value}.label`, {
                                                days: remainingDays,
                                            })}
                                        />
                                        <span>
                                            {t(`invoice.missing.mode.${value}.label`, { days: remainingDays })}
                                        </span>
                                        <span className="tabular-nums text-muted-foreground">
                                            {formatMoney(totals[value])}
                                        </span>
                                    </label>
                                );
                            })}
                        </RadioGroup>
                        <span className="text-xs text-muted-foreground sm:ml-auto">
                            {t("invoice.missing.sms_count", { count: smsClients.length })}
                        </span>
                    </div>
                    {/* One line each, so the footer does not move when the mode changes. */}
                    <p className="min-h-4 text-xs text-muted-foreground">{modeHint}</p>
                    <p className="text-xs text-muted-foreground">{t("invoice.missing.note")}</p>
                </div>
            </div>
        </MyDialog>
    );
};

export default MissingInvoiceDialog;
