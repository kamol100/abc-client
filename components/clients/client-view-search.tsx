"use client";

import { useEffect, useRef, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { Command as CommandPrimitive } from "cmdk";
import { Loader2, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import MyBadge from "@/components/my-badge";
import { CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { useClientDetailPrefetch } from "@/components/clients/client-detail-query";
import { getClientId, type ClientRow } from "@/components/clients/client-type";
import useApiQuery, { type PaginatedApiResponse } from "@/hooks/use-api-query";
import { cn } from "@/lib/utils";

/** Query key of the search results. Not under ["clients"], so the overlay's Previous / Next keeps its list. */
export const CLIENT_VIEW_SEARCH_QUERY_KEY = "client-view-search";

/** Wait this long after the last key before asking the API. */
export const CLIENT_VIEW_SEARCH_DEBOUNCE_MS = 300;

type Props = {
    /** The client on screen: picking it again only closes the list. */
    currentClientId?: string;
    onSelect: (clientId: string) => void;
    className?: string;
};

function ClientSearchResult({
    client,
    isCurrent,
    onSelect,
}: {
    client: ClientRow;
    isCurrent: boolean;
    onSelect: (clientId: string) => void;
}) {
    const { t } = useTranslation();
    const id = getClientId(client) ?? "";
    const isActive = Number(client.status ?? 0) === 1;
    // Resting on a result loads the client, so it shows at once when picked.
    const prefetch = useClientDetailPrefetch(isCurrent ? undefined : id);
    const details = [client.phone, client.pppoe_username, client.current_address].filter(
        (part): part is string => Boolean(part && part.trim()),
    );

    return (
        <CommandItem
            value={id}
            onSelect={() => onSelect(id)}
            onPointerEnter={prefetch.onPointerEnter}
            onPointerLeave={prefetch.onPointerLeave}
            className="flex flex-col items-start gap-0.5"
            data-testid="client-view-search-result"
        >
            <span className="flex w-full min-w-0 items-center gap-2">
                <span className="truncate font-medium">{client.name}</span>
                {client.sid ? (
                    <span className="shrink-0 rounded bg-muted px-1.5 text-xs text-muted-foreground">{client.sid}</span>
                ) : null}
                {/* Same green / red badge as the reseller list. */}
                <MyBadge
                    type={isActive ? "success" : "error"}
                    variant="soft"
                    size="sm"
                    icon={false}
                    className="shrink-0"
                    data-testid="client-view-search-status"
                >
                    {isActive ? t("common.active") : t("common.inactive")}
                </MyBadge>
                {isCurrent ? (
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">{t("client.view_search.current")}</span>
                ) : null}
            </span>
            {details.length > 0 ? (
                <span className="w-full truncate text-xs text-muted-foreground">{details.join(" · ")}</span>
            ) : null}
        </CommandItem>
    );
}

/**
 * Search box in the client view's header. Finds clients like the client list's search (`any`: name, phone,
 * PPPoE username, SID, address…) and lists them in a dropdown; picking one loads it in the view.
 */
export default function ClientViewSearch({ currentClientId, onSelect, className }: Props) {
    const { t } = useTranslation();
    const anchorRef = useRef<HTMLDivElement>(null);
    const [term, setTerm] = useState("");
    const [search, setSearch] = useState("");
    const [focused, setFocused] = useState(false);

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
    const open = focused && typed;
    // Until the API has answered for what is typed now, the old results are not shown as "no client".
    const settled = search === term.trim() && !isFetching;
    const clients = search !== "" ? data?.data?.data ?? [] : [];

    const pick = (clientId: string) => {
        setTerm("");
        setSearch("");
        setFocused(false);
        if (clientId && clientId !== currentClientId) onSelect(clientId);
    };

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
                            // Not type="search": its own clear (×) button would sit on the loading spinner.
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
                            onKeyDown={(event) => {
                                if (event.key === "Escape") {
                                    // Close the list only; Esc must not close the modal / drawer around the view.
                                    if (open) event.stopPropagation();
                                    setFocused(false);
                                }
                            }}
                            placeholder={t("client.view_search.placeholder")}
                            aria-label={t("client.view_search.placeholder")}
                            // h-9: the height of the header's icon buttons (size="icon"), so the row lines up.
                            className="h-9 pl-8 pr-8"
                            data-testid="client-view-search"
                        />
                        {/* Always in place, only hidden: the box does not change size while it loads. */}
                        <Loader2
                            aria-hidden
                            className={cn(
                                "pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground",
                                !(typed && !settled) && "invisible",
                            )}
                        />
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
                    <CommandList className="max-h-80" data-testid="client-view-search-list">
                        {clients.map((client) => {
                            const id = getClientId(client);
                            if (!id) return null;
                            return (
                                <ClientSearchResult
                                    key={id}
                                    client={client}
                                    isCurrent={id === currentClientId}
                                    onSelect={pick}
                                />
                            );
                        })}
                        {clients.length === 0 ? (
                            <div className="py-6 text-center text-sm text-muted-foreground" role="status">
                                {settled ? t("client.view_search.empty") : t("client.view_search.searching")}
                            </div>
                        ) : null}
                    </CommandList>
                </PopoverContent>
            </Popover>
        </CommandPrimitive>
    );
}
