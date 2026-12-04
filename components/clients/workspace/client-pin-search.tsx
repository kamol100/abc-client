"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { Command as CommandPrimitive } from "cmdk";
import { Loader2, Pin, Search, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import MyBadge from "@/components/my-badge";
import { MyDialog } from "@/components/my-dialog";
import { CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { useClientDetailPrefetch } from "@/components/clients/client-detail-query";
import { getClientId, type ClientRow } from "@/components/clients/client-type";
import { CLIENT_PIN_LIMIT, useClientPins, type PinnableClient } from "@/components/clients/workspace/use-client-pins";
import useApiQuery, { type PaginatedApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";

/** Typing waits this long before the API is asked. */
export const CLIENT_VIEW_SEARCH_DEBOUNCE_MS = 300;
/** Not under ["clients"], so the modal / drawer's Previous / Next keeps the list it was opened from. */
export const CLIENT_VIEW_SEARCH_QUERY_KEY = "client-view-search";

type Props = {
    /** The client on screen: picking it again only closes the list. */
    currentClientId?: string;
    /** The record on screen. With it, the list of an empty box starts with "Pin this client". */
    currentClient?: PinnableClient | null;
    onSelect: (clientId: string) => void;
    className?: string;
};

/** A small button inside a list row. It never picks the row and never takes the focus from the search box. */
function RowIconButton({
    label,
    onPress,
    className,
    testId,
    pressed,
    children,
}: {
    label: string;
    onPress: () => void;
    className?: string;
    testId: string;
    pressed?: boolean;
    children: ReactNode;
}) {
    const stop = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
    };

    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={pressed}
            data-testid={testId}
            onPointerDown={(event) => event.stopPropagation()}
            onMouseDown={stop}
            onClick={(event) => {
                stop(event);
                onPress();
            }}
            className={cn(
                "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                className,
            )}
        >
            {children}
        </button>
    );
}

function ClientLine({
    id,
    client,
    isCurrent,
    onSelect,
    value,
    testId,
    action,
}: {
    id: string;
    client: PinnableClient;
    isCurrent: boolean;
    onSelect: (clientId: string) => void;
    /** cmdk tells rows apart by this. */
    value: string;
    testId: string;
    action: ReactNode;
}) {
    const { t } = useTranslation();
    const isActive = Number(client.status ?? 0) === 1;
    // Resting on a row loads the client, so it shows at once when picked.
    const prefetch = useClientDetailPrefetch(isCurrent ? undefined : id);
    const details = [client.phone, client.pppoe_username, client.current_address].filter((part): part is string =>
        Boolean(part && part.trim()),
    );

    return (
        <CommandItem
            value={value}
            onSelect={() => onSelect(id)}
            onPointerEnter={prefetch.onPointerEnter}
            onPointerLeave={prefetch.onPointerLeave}
            className="flex items-center gap-2"
            data-testid={testId}
        >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex w-full min-w-0 items-center gap-2">
                    <span className="truncate font-medium">{client.name}</span>
                    {client.sid ? (
                        <span className="shrink-0 rounded bg-muted px-1.5 text-xs text-muted-foreground">
                            {client.sid}
                        </span>
                    ) : null}
                    <MyBadge
                        type={isActive ? "success" : "error"}
                        variant="soft"
                        size="sm"
                        icon={false}
                        className="shrink-0"
                        data-testid="client-pin-search-status"
                    >
                        {isActive ? t("common.active") : t("common.inactive")}
                    </MyBadge>
                    {isCurrent ? (
                        <span className="shrink-0 text-xs text-muted-foreground">
                            {t("client.view_search.current")}
                        </span>
                    ) : null}
                </span>
                {details.length > 0 ? (
                    <span className="w-full truncate text-xs text-muted-foreground">{details.join(" · ")}</span>
                ) : null}
            </span>
            {action}
        </CommandItem>
    );
}

/**
 * Search box of the client workspace. Typing finds clients (name, phone, PPPoE username, SID, address…).
 * With nothing typed, focusing the box (or its pin button) lists the pinned clients, under a "Pin this client"
 * row while the open client is not pinned yet. While pins are listed, the pin button becomes "remove all pins",
 * which asks before it removes them.
 */
export default function ClientPinSearch({ currentClientId, currentClient, onSelect, className }: Props) {
    const { t } = useTranslation();
    const anchorRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const [term, setTerm] = useState("");
    const [search, setSearch] = useState("");
    const [focused, setFocused] = useState(false);
    const [confirmClear, setConfirmClear] = useState(false);
    const { pins, isPinned, pin, unpin, clear } = useClientPins();

    useEffect(() => {
        const timer = setTimeout(() => setSearch(term.trim()), CLIENT_VIEW_SEARCH_DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [term]);

    const { data, isFetching } = useApiQuery<PaginatedApiResponse<ClientRow>>({
        queryKey: [CLIENT_VIEW_SEARCH_QUERY_KEY],
        url: "clients",
        params: { any: search },
        pagination: false,
        enabled: search !== "",
        placeholderData: keepPreviousData,
    });

    const typed = term.trim() !== "";
    const hasPins = pins.length > 0;
    const showResults = focused && typed;
    const showPins = focused && !typed && hasPins;
    // The open client can be pinned without searching for it.
    const canPinCurrent = !!currentClientId && !!currentClient && !isPinned(currentClientId);
    const showHome = focused && !typed && (hasPins || canPinCurrent);
    const open = showResults || showHome;
    // Until the API has answered for what is typed now, the old results are not shown as "no client".
    const settled = search === term.trim() && !isFetching;
    const clients = search !== "" ? (data?.data?.data ?? []) : [];

    const pick = (clientId: string) => {
        setTerm("");
        setSearch("");
        setFocused(false);
        inputRef.current?.blur();
        if (clientId && clientId !== currentClientId) onSelect(clientId);
    };

    const togglePin = (id: string, client: PinnableClient) => {
        if (isPinned(id)) {
            unpin(id);
            return;
        }
        if (!pin(id, client)) toast.info(t("client.workspace.pin_limit", { count: CLIENT_PIN_LIMIT }));
    };

    const onPinButton = () => {
        if (showPins) {
            // Removing every pin is asked first; the list closes behind the question.
            setFocused(false);
            inputRef.current?.blur();
            setConfirmClear(true);
            return;
        }
        setTerm("");
        setSearch("");
        setFocused(true);
        inputRef.current?.focus();
    };

    const pinButtonLabel = showPins
        ? t("client.workspace.clear_pins")
        : t("client.workspace.show_pins", { count: pins.length });

    return (
        <CommandPrimitive shouldFilter={false} loop className={cn("w-full", className)}>
            <Popover open={open} onOpenChange={(next) => !next && setFocused(false)}>
                <PopoverAnchor asChild>
                    <div ref={anchorRef} className="relative h-9 w-full">
                        <Search
                            aria-hidden
                            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                            ref={inputRef}
                            // Not type="search": its own clear (×) button would sit on the suffix.
                            type="text"
                            role="combobox"
                            aria-expanded={open}
                            aria-autocomplete="list"
                            value={term}
                            onChange={(event) => {
                                setTerm(event.target.value);
                                setFocused(true);
                            }}
                            onFocus={() => setFocused(true)}
                            // The box can keep the focus after the list closed: a click opens it again.
                            onClick={() => setFocused(true)}
                            onKeyDown={(event) => {
                                if (event.key === "Escape") {
                                    // Close the list only; Esc must not close the modal / drawer around the view.
                                    if (open) event.stopPropagation();
                                    setFocused(false);
                                }
                            }}
                            placeholder={t("client.view_search.placeholder")}
                            aria-label={t("client.view_search.placeholder")}
                            // pr-16: the spinner and the pin button each have a fixed slot, so the text never moves.
                            className="h-9 pl-8 pr-16"
                            data-testid="client-pin-search"
                        />
                        <Loader2
                            aria-hidden
                            className={cn(
                                "pointer-events-none absolute right-10 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground",
                                !(typed && !settled) && "invisible",
                            )}
                        />
                        {hasPins ? (
                            <button
                                type="button"
                                title={pinButtonLabel}
                                aria-label={pinButtonLabel}
                                data-testid={showPins ? "client-pin-clear-all" : "client-pin-show"}
                                // Keeps the focus in the search box, so the list stays open.
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={onPinButton}
                                className={cn(
                                    "absolute right-1 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    showPins
                                        ? "text-destructive hover:bg-destructive/10"
                                        : "text-primary hover:bg-muted",
                                )}
                            >
                                {showPins ? (
                                    <Trash2 aria-hidden className="size-4" />
                                ) : (
                                    <Pin aria-hidden className="size-4 fill-current" />
                                )}
                            </button>
                        ) : null}
                    </div>
                </PopoverAnchor>
                <PopoverContent
                    align="start"
                    sideOffset={4}
                    className="w-[var(--radix-popover-trigger-width)] min-w-72 p-1"
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    onCloseAutoFocus={(event) => event.preventDefault()}
                    onInteractOutside={(event) => {
                        // A click in the search box keeps the list open.
                        if (anchorRef.current?.contains(event.target as Node)) event.preventDefault();
                    }}
                >
                    {showHome ? (
                        <CommandList className="max-h-80" data-testid="client-pin-list">
                            {canPinCurrent && currentClientId && currentClient ? (
                                <CommandItem
                                    value="pin-current"
                                    // The list stays open: the client shows in it at once.
                                    onSelect={() => togglePin(currentClientId, currentClient)}
                                    className="flex items-center gap-2"
                                    data-testid="client-pin-current"
                                >
                                    <Pin aria-hidden className="size-4 shrink-0 text-primary" />
                                    <span className="shrink-0 font-medium">{t("client.workspace.pin_current")}</span>
                                    <span className="min-w-0 truncate text-xs text-muted-foreground">
                                        {currentClient.name}
                                    </span>
                                </CommandItem>
                            ) : null}
                            {hasPins ? (
                                <div className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-muted-foreground">
                                    <Pin aria-hidden className="size-3.5" />
                                    {t("client.workspace.pinned_title", { count: pins.length })}
                                </div>
                            ) : null}
                            {pins.map((pinned) => (
                                <ClientLine
                                    key={pinned.id}
                                    id={pinned.id}
                                    client={pinned}
                                    value={`pin-${pinned.id}`}
                                    isCurrent={pinned.id === currentClientId}
                                    onSelect={pick}
                                    testId="client-pin-item"
                                    action={
                                        <RowIconButton
                                            label={t("client.workspace.remove_pin")}
                                            onPress={() => unpin(pinned.id)}
                                            testId="client-pin-remove"
                                            className="hover:text-destructive"
                                        >
                                            <Trash2 aria-hidden className="size-4" />
                                        </RowIconButton>
                                    }
                                />
                            ))}
                        </CommandList>
                    ) : (
                        <CommandList className="max-h-80" data-testid="client-pin-search-list">
                            {clients.map((client) => {
                                const id = getClientId(client);
                                if (!id) return null;
                                const pinnedNow = isPinned(id);
                                return (
                                    <ClientLine
                                        key={id}
                                        id={id}
                                        client={client}
                                        value={id}
                                        isCurrent={id === currentClientId}
                                        onSelect={pick}
                                        testId="client-pin-search-result"
                                        action={
                                            <RowIconButton
                                                label={t(pinnedNow ? "client.workspace.unpin" : "client.workspace.pin")}
                                                onPress={() => togglePin(id, client)}
                                                testId="client-pin-toggle"
                                                pressed={pinnedNow}
                                                className={cn(pinnedNow && "text-primary")}
                                            >
                                                <Pin
                                                    aria-hidden
                                                    className={cn("size-4", pinnedNow && "fill-current")}
                                                />
                                            </RowIconButton>
                                        }
                                    />
                                );
                            })}
                            {clients.length === 0 ? (
                                <div className="py-6 text-center text-sm text-muted-foreground" role="status">
                                    {settled ? t("client.view_search.empty") : t("client.view_search.searching")}
                                </div>
                            ) : null}
                        </CommandList>
                    )}
                </PopoverContent>
            </Popover>
            <MyDialog
                open={confirmClear}
                onOpenChange={setConfirmClear}
                size="sm"
                variant="destructive"
                title="client.workspace.clear_pins_title"
                description="client.workspace.clear_pins_description"
                showFooter
                cancelText="common.cancel"
                confirmText="client.workspace.clear_pins"
                onConfirm={clear}
            />
        </CommandPrimitive>
    );
}
