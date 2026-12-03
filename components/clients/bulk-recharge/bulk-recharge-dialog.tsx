"use client";

import { FC, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { format } from "date-fns";
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, Search, TriangleAlert, Users, Wallet } from "lucide-react";
import { MyDialog } from "@/components/my-dialog";
import MyBadge from "@/components/my-badge";
import MyButton from "@/components/my-button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import useApiMutation from "@/hooks/use-api-mutation";
import useApiQuery, { ApiResponse } from "@/hooks/use-api-query";
import { useMyWallet } from "@/hooks/use-my-wallet";
import { formatMoney, toNumber } from "@/lib/helper/helper";
import { cn } from "@/lib/utils";
import {
    DAY_CHOICES,
    DEFAULT_DAYS,
    daysUntil,
    nextEndDate,
    parseDays,
    priceForDays,
} from "@/components/clients/bulk-recharge/bulk-recharge-cost";

export type BulkRechargeFilter = "expiring" | "expired" | "all";
/** By termination date: "asc" is the soonest first. Clients with no end date are always last. */
export type BulkRechargeSort = "asc" | "desc";
export type BulkRechargeStatus = "all" | "active" | "inactive";
/** By `termination_option`: "auto" also covers clients that were never switched off. */
export type BulkRechargeTermination = "all" | "auto" | "manual";

export type BulkRechargeClient = {
    uuid: string;
    sid: string | null;
    name: string;
    phone: string | null;
    pppoe_username: string | null;
    status: number;
    termination_option?: "auto" | "manual";
    /** "YYYY-MM-DD" */
    termination_date: string | null;
    package_name: string | null;
    buying_price: number;
    price: number;
};

type BulkRechargeList = {
    filter: BulkRechargeFilter;
    /** "YYYY-MM-DD", the server's today */
    today: string;
    creates_invoice: boolean;
    max_clients: number;
    counts: { expiring: number; expired: number };
    clients: BulkRechargeClient[];
    pagination: { current_page: number; last_page: number; per_page: number; total: number };
};

type BulkRechargeResult = { recharged: number; cost: number; invoice_amount: number | null; activation_queued: number };
type BulkRechargePayload = { client_uuids: string[]; days: number };

export const BULK_RECHARGE_KEY = "reseller-bulk-recharge";
const FILTERS: BulkRechargeFilter[] = ["expiring", "expired", "all"];
/** How far ahead the "expiring" filter looks: 0 is today only. The API takes 0 to 10. */
const EXPIRING_DAY_CHOICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const DEFAULT_EXPIRING_DAYS = 7;
const STATUSES: BulkRechargeStatus[] = ["all", "active", "inactive"];
const TERMINATIONS: BulkRechargeTermination[] = ["auto", "manual", "all"];
const SEARCH_DELAY_MS = 300;
const SKELETON_ROWS = 6;
const FALLBACK_MAX = 50;

function todayIso(): string {
    return new Date().toISOString().slice(0, 10);
}

function showDate(date: string): string {
    const parsed = new Date(`${date}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? date : format(parsed, "dd MMM yyyy");
}

interface BulkRechargeDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

const BulkRechargeDialog: FC<BulkRechargeDialogProps> = ({ open, onOpenChange }) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const [filter, setFilter] = useState<BulkRechargeFilter>("expiring");
    const [expiringDays, setExpiringDays] = useState(DEFAULT_EXPIRING_DAYS);
    const [searchText, setSearchText] = useState("");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState<BulkRechargeSort>("asc");
    const [status, setStatus] = useState<BulkRechargeStatus>("all");
    // Clients switched off by hand are left out unless asked for.
    const [termination, setTermination] = useState<BulkRechargeTermination>("auto");
    const [selected, setSelected] = useState<Map<string, BulkRechargeClient>>(new Map());
    const [dayChoice, setDayChoice] = useState<number | "other">(DEFAULT_DAYS);
    const [otherDays, setOtherDays] = useState("");

    useEffect(() => {
        const timer = window.setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [searchText]);

    const params = useMemo(
        () => ({
            filter,
            // Sent with every filter: the count on the "expiring" chip uses it too.
            days: expiringDays,
            sort,
            ...(status === "all" ? {} : { status }),
            ...(termination === "all" ? {} : { termination }),
            ...(search ? { any: search } : {}),
        }),
        [filter, expiringDays, sort, status, termination, search],
    );
    const { data, isLoading, isFetching, isError, setCurrentPage } = useApiQuery<ApiResponse<BulkRechargeList>>({
        queryKey: [BULK_RECHARGE_KEY],
        url: "reseller-bulk-recharge/clients",
        params,
        enabled: open,
        staleTime: 0,
    });
    const { balance, isSuccess: walletLoaded } = useMyWallet(open);

    const list = data?.data;
    const clients = useMemo(() => list?.clients ?? [], [list]);
    const today = list?.today ?? todayIso();
    const maxClients = list?.max_clients ?? FALLBACK_MAX;
    const createsInvoice = list?.creates_invoice ?? false;
    const page = list?.pagination;

    const days = dayChoice === "other" ? parseDays(otherDays) : dayChoice;
    const chosen = useMemo(() => [...selected.values()], [selected]);
    const total = days ? chosen.reduce((sum, client) => sum + priceForDays(toNumber(client.buying_price), days), 0) : 0;
    const walletAfter = toNumber(balance) - total;
    // A client the API would refuse: no buying price, or no selling price while invoices are made.
    const blocked = (client: BulkRechargeClient) =>
        toNumber(client.buying_price) <= 0 || (createsInvoice && toNumber(client.price) <= 0);
    const blockedCount = chosen.filter(blocked).length;
    const full = selected.size >= maxClients;

    const visibleSelectable = clients.filter((client) => !blocked(client));
    const allVisibleSelected =
        visibleSelectable.length > 0 && visibleSelectable.every((client) => selected.has(client.uuid));

    const toggle = (client: BulkRechargeClient, checked: boolean) => {
        setSelected((current) => {
            const next = new Map(current);
            if (checked && next.size < maxClients) next.set(client.uuid, client);
            if (!checked) next.delete(client.uuid);
            return next;
        });
    };

    const toggleVisible = (checked: boolean) => {
        setSelected((current) => {
            const next = new Map(current);
            for (const client of visibleSelectable) {
                if (!checked) next.delete(client.uuid);
                else if (next.size < maxClients) next.set(client.uuid, client);
            }
            return next;
        });
    };

    const reset = () => {
        setSelected(new Map());
        setDayChoice(DEFAULT_DAYS);
        setOtherDays("");
    };

    const { mutate: recharge, isPending } = useApiMutation<BulkRechargeResult, BulkRechargePayload>({
        url: "/reseller-bulk-recharge",
        method: "POST",
        onSuccess: (result) => {
            toast.success(t("client.bulk_recharge.success", { count: toNumber(result?.recharged) }));
            const queued = toNumber(result?.activation_queued);
            if (queued > 0) toast.info(t("client.bulk_recharge.activation_queued", { count: queued }));
            reset();
            onOpenChange(false);
            [BULK_RECHARGE_KEY, "clients", "my-wallet", "client-wallets"].forEach((key) =>
                queryClient.invalidateQueries({ queryKey: [key] }),
            );
        },
    });

    const canRecharge =
        selected.size > 0 && days !== null && blockedCount === 0 && walletLoaded && walletAfter >= 0 && !isPending;

    let problem: string | null = null;
    if (dayChoice === "other" && otherDays.trim() !== "" && days === null) problem = t("client.bulk_recharge.errors.days");
    else if (blockedCount > 0) problem = t("client.bulk_recharge.errors.blocked", { count: blockedCount });
    else if (walletLoaded && selected.size > 0 && walletAfter < 0) problem = t("client.bulk_recharge.errors.balance");

    const expiringLabel = (days: number) =>
        days === 0
            ? t("client.bulk_recharge.filters.expiring_today")
            : t("client.bulk_recharge.filters.expiring_in", { count: days });

    const filterLabel = (value: BulkRechargeFilter) => {
        const count = value === "all" ? null : list?.counts?.[value];
        const label = value === "expiring" ? expiringLabel(expiringDays) : t(`client.bulk_recharge.filters.${value}`);
        return count === undefined || count === null ? label : `${label} · ${count}`;
    };

    const expiryBadge = (client: BulkRechargeClient) => {
        if (!client.termination_date) return null;
        const left = daysUntil(client.termination_date, today);
        if (left < 0) {
            return (
                <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
                    {t("client.bulk_recharge.expired_ago", { count: -left })}
                </span>
            );
        }
        return (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                {left === 0 ? t("client.bulk_recharge.today") : t("client.bulk_recharge.days_left", { count: left })}
            </span>
        );
    };

    return (
        <MyDialog
            open={open}
            onOpenChange={(next) => {
                if (!next) reset();
                onOpenChange(next);
            }}
            title="client.bulk_recharge.title"
            size="4xl"
            loading={isPending}
            headerCenter={
                <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted px-3 py-1 text-sm">
                    <Wallet className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                    <span className="text-muted-foreground">{t("client.bulk_recharge.balance")}</span>
                    {/* A fixed width while loading, so the chip does not grow when the balance arrives. */}
                    <span className="min-w-12 text-right font-semibold tabular-nums">
                        {walletLoaded ? formatMoney(balance) : "—"}
                    </span>
                </span>
            }
            headerAction={
                <span className="inline-flex items-center gap-3 rounded-full border px-3 py-1 text-sm">
                    <span>
                        <span className="text-muted-foreground">{t("client.bulk_recharge.total")}</span>{" "}
                        <span className="font-semibold tabular-nums">{formatMoney(total)}</span>
                    </span>
                    <span>
                        <span className="text-muted-foreground">{t("client.bulk_recharge.wallet_after")}</span>{" "}
                        <span className={cn("tabular-nums", walletAfter < 0 && "font-semibold text-destructive")}>
                            {walletLoaded ? formatMoney(walletAfter) : "—"}
                        </span>
                    </span>
                </span>
            }
            footer={({ close }) => (
                <div className="flex w-full flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium">
                            {t("client.bulk_recharge.selected", { count: selected.size, max: maxClients })}
                        </span>
                        <span className="text-muted-foreground">{t("client.bulk_recharge.recharge_by")}</span>
                        {DAY_CHOICES.map((choice) => (
                            <MyButton
                                key={choice}
                                type="button"
                                size="sm"
                                variant={dayChoice === choice ? "default" : "outline"}
                                aria-pressed={dayChoice === choice}
                                onClick={() => setDayChoice(choice)}
                            >
                                {t("client.bulk_recharge.days_short", { count: choice })}
                            </MyButton>
                        ))}
                        <Input
                            inputMode="numeric"
                            aria-label={t("client.bulk_recharge.other_days")}
                            placeholder={t("client.bulk_recharge.other_days")}
                            value={otherDays}
                            onFocus={() => setDayChoice("other")}
                            onChange={(event) => {
                                setDayChoice("other");
                                setOtherDays(event.target.value);
                            }}
                            className={cn("h-8 w-24", dayChoice === "other" && "border-primary")}
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                        {/* One line is kept for the reason, so the buttons do not jump when it appears. */}
                        <span role="alert" className="min-h-5 min-w-0 flex-1 text-destructive">
                            {problem}
                        </span>
                        <div className="ml-auto flex gap-2">
                            <MyButton
                                type="button"
                                action="cancel"
                                variant="outline"
                                onClick={close}
                                disabled={isPending}
                                title={t("common.cancel")}
                            />
                            <MyButton
                                type="button"
                                action="save"
                                variant="default"
                                loading={isPending}
                                disabled={!canRecharge}
                                onClick={() =>
                                    days !== null && recharge({ client_uuids: [...selected.keys()], days })
                                }
                            >
                                {t("client.bulk_recharge.submit", { count: selected.size })}
                            </MyButton>
                        </div>
                    </div>
                </div>
            )}
        >
            {/* Room on every side, so the search box's focus ring is not cut off by the scrolling body. */}
            <div className="flex flex-col gap-3 p-1">
                {/* One line from md up; every control is h-8, the height of the small buttons. */}
                <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
                    <label className="relative min-w-0 flex-1 basis-full md:basis-40">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                        <Input
                            value={searchText}
                            onChange={(event) => setSearchText(event.target.value)}
                            placeholder={t("client.bulk_recharge.search")}
                            aria-label={t("client.bulk_recharge.search")}
                            className="h-8 pl-8 text-xs md:text-xs"
                        />
                    </label>
                    {FILTERS.map((value) => {
                        const chip = (
                            <MyButton
                                key={value}
                                type="button"
                                size="sm"
                                variant={filter === value ? "default" : "outline"}
                                aria-pressed={filter === value}
                                onClick={() => setFilter(value)}
                                className={cn("shrink-0", value === "expiring" && "rounded-r-none")}
                            >
                                {filterLabel(value)}
                            </MyButton>
                        );
                        if (value !== "expiring") return chip;
                        // The chip shows the list; the arrow next to it changes how many days ahead it looks.
                        return (
                            <div key={value} className="flex shrink-0">
                                {chip}
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <MyButton
                                            type="button"
                                            size="sm"
                                            variant={filter === value ? "default" : "outline"}
                                            aria-label={t("client.bulk_recharge.expiring_days")}
                                            className="rounded-l-none border-l border-l-border px-1.5"
                                        >
                                            <ChevronDown className="h-4 w-4" aria-hidden />
                                        </MyButton>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        {EXPIRING_DAY_CHOICES.map((days) => (
                                            <DropdownMenuItem
                                                key={days}
                                                onSelect={() => {
                                                    setExpiringDays(days);
                                                    setFilter("expiring");
                                                }}
                                            >
                                                <Check
                                                    className={cn("h-4 w-4", days !== expiringDays && "invisible")}
                                                    aria-hidden
                                                />
                                                {expiringLabel(days)}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        );
                    })}
                    <Select value={status} onValueChange={(value) => setStatus(value as BulkRechargeStatus)}>
                        {/* A fixed width, so the row does not move when another status is chosen. */}
                        <SelectTrigger className="h-8 w-28 shrink-0 text-xs" aria-label={t("client.bulk_recharge.status")}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {STATUSES.map((value) => (
                                <SelectItem key={value} value={value}>
                                    {t(`client.bulk_recharge.statuses.${value}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select value={termination} onValueChange={(value) => setTermination(value as BulkRechargeTermination)}>
                        {/* A fixed width, so the row does not move when another termination is chosen. */}
                        <SelectTrigger className="h-8 w-32 shrink-0 text-xs" aria-label={t("client.bulk_recharge.termination")}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {TERMINATIONS.map((value) => (
                                <SelectItem key={value} value={value}>
                                    {t(`client.bulk_recharge.terminations.${value}`)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* One line is kept for this note, so the list does not move when the settings arrive. */}
                <p className="min-h-5 text-xs text-muted-foreground">
                    {list ? t(createsInvoice ? "client.bulk_recharge.note_invoice" : "client.bulk_recharge.note_no_invoice") : ""}
                </p>

                <div className="rounded-md border">
                    <div className="flex items-center gap-3 border-b bg-muted/50 px-3 py-2">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                            <Checkbox
                                checked={allVisibleSelected}
                                disabled={visibleSelectable.length === 0 || (full && !allVisibleSelected)}
                                onCheckedChange={(checked) => toggleVisible(checked === true)}
                                aria-label={t("client.bulk_recharge.select_page")}
                            />
                            <span className="truncate text-sm font-medium">{t("client.bulk_recharge.select_page")}</span>
                            {full && (
                                <span className="truncate text-xs text-muted-foreground">
                                    {t("client.bulk_recharge.max_reached", { max: maxClients })}
                                </span>
                            )}
                        </label>
                        <button
                            type="button"
                            onClick={() => setSort(sort === "asc" ? "desc" : "asc")}
                            aria-label={t(`client.bulk_recharge.sort.${sort}`)}
                            title={t(`client.bulk_recharge.sort.${sort}`)}
                            className="flex w-28 shrink-0 items-center gap-1 rounded-sm text-left text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-40"
                        >
                            <span className="truncate">{t("client.bulk_recharge.termination_date")}</span>
                            {sort === "asc" ? (
                                <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            ) : (
                                <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            )}
                        </button>
                        {/* From sm up; on a phone the buying price is in the client's second line. */}
                        <span className="hidden w-24 shrink-0 truncate text-right text-xs font-medium text-muted-foreground sm:block">
                            {t("client.bulk_recharge.buying_price")}
                        </span>
                        <span className="w-28 shrink-0 text-right text-xs text-muted-foreground">
                            {days ? t("client.bulk_recharge.cost_for", { count: days }) : ""}
                        </span>
                    </div>

                    {/* Fixed height: loading, empty and loaded lists take the same room. */}
                    <div className={cn("h-80 divide-y overflow-y-auto", isFetching && !isLoading && "opacity-70")}>
                        {isLoading ? (
                            Array.from({ length: SKELETON_ROWS }, (_, index) => (
                                <div key={index} className="flex items-center gap-3 px-3 py-2" aria-hidden>
                                    <Skeleton className="h-4 w-4 shrink-0" />
                                    <div className="min-w-0 flex-1 space-y-1.5">
                                        <Skeleton className="h-4 w-40" />
                                        <Skeleton className="h-3 w-56" />
                                    </div>
                                    <div className="w-28 shrink-0 space-y-1.5 sm:w-40">
                                        <Skeleton className="h-4 w-20" />
                                        <Skeleton className="h-3 w-16" />
                                    </div>
                                    <div className="hidden w-24 shrink-0 justify-end sm:flex">
                                        <Skeleton className="h-4 w-14" />
                                    </div>
                                    <div className="flex w-28 shrink-0 justify-end">
                                        <Skeleton className="h-4 w-16" />
                                    </div>
                                </div>
                            ))
                        ) : clients.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center gap-3 px-3 text-center text-muted-foreground">
                                <Users className="h-10 w-10" aria-hidden />
                                <p className="text-sm">{t(isError ? "common.request_failed" : "client.bulk_recharge.empty")}</p>
                            </div>
                        ) : (
                            clients.map((client) => {
                                const isSelected = selected.has(client.uuid);
                                const isBlocked = blocked(client);
                                const cost = days ? priceForDays(toNumber(client.buying_price), days) : 0;
                                return (
                                    <label
                                        key={client.uuid}
                                        className={cn(
                                            "flex items-center gap-3 px-3 py-2",
                                            isBlocked ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:bg-muted/50",
                                            isSelected && "bg-muted/50",
                                        )}
                                    >
                                        <Checkbox
                                            checked={isSelected}
                                            disabled={isBlocked || (full && !isSelected)}
                                            onCheckedChange={(checked) => toggle(client, checked === true)}
                                            aria-label={client.name}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">
                                                {client.name}
                                                <MyBadge
                                                    type={client.status === 1 ? "success" : "error"}
                                                    variant="soft"
                                                    size="sm"
                                                    icon={false}
                                                    className="ml-2 align-middle font-normal"
                                                >
                                                    {t(client.status === 1 ? "client.bulk_recharge.active" : "client.bulk_recharge.inactive")}
                                                </MyBadge>
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {[client.sid, client.pppoe_username, client.package_name].filter(Boolean).join(" · ")}
                                                <span className="tabular-nums sm:hidden">
                                                    {" · "}
                                                    {t("client.bulk_recharge.buying_price")} {formatMoney(toNumber(client.buying_price))}
                                                </span>
                                            </p>
                                            {isBlocked && (
                                                <p className="flex items-center gap-1 text-xs text-destructive">
                                                    <TriangleAlert className="h-3 w-3 shrink-0" aria-hidden />
                                                    {t(
                                                        toNumber(client.buying_price) <= 0
                                                            ? "client.bulk_recharge.no_buying_price"
                                                            : "client.bulk_recharge.no_price",
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                        <div className="w-28 shrink-0 text-xs sm:w-40">
                                            {client.termination_date ? (
                                                <div className="flex flex-col items-start gap-0.5">
                                                    <span className="tabular-nums">{showDate(client.termination_date)}</span>
                                                    {expiryBadge(client)}
                                                </div>
                                            ) : (
                                                <span className="text-muted-foreground">{t("client.bulk_recharge.no_end_date")}</span>
                                            )}
                                        </div>
                                        <div className="hidden w-24 shrink-0 text-right text-sm tabular-nums sm:block">
                                            {formatMoney(toNumber(client.buying_price))}
                                        </div>
                                        <div className="w-28 shrink-0 text-right">
                                            <p className="text-sm font-medium tabular-nums">{formatMoney(cost)}</p>
                                            {isSelected && days ? (
                                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                                    {t("client.bulk_recharge.until", {
                                                        date: showDate(nextEndDate(client.termination_date, today, days)),
                                                    })}
                                                </p>
                                            ) : null}
                                        </div>
                                    </label>
                                );
                            })
                        )}
                    </div>

                    {page && page.last_page > 1 && (
                        <div className="flex items-center justify-end gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
                            <span>{t("client.bulk_recharge.page", { page: page.current_page, pages: page.last_page })}</span>
                            <MyButton
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-7 w-7"
                                aria-label={t("client.bulk_recharge.previous")}
                                disabled={page.current_page <= 1}
                                onClick={() => setCurrentPage(page.current_page - 1)}
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </MyButton>
                            <MyButton
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-7 w-7"
                                aria-label={t("client.bulk_recharge.next")}
                                disabled={page.current_page >= page.last_page}
                                onClick={() => setCurrentPage(page.current_page + 1)}
                            >
                                <ChevronRight className="h-4 w-4" />
                            </MyButton>
                        </div>
                    )}
                </div>
            </div>
        </MyDialog>
    );
};

export default BulkRechargeDialog;
