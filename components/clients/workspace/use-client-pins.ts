"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useProfile } from "@/context/app-provider";
import { useClientViewSettings } from "@/components/clients/workspace/use-client-view-settings";
import type { PinnedClient } from "@/types/app";

export type { PinnedClient };

/** What a client must have to be pinned: the list row and the detail record both fit. */
export type PinnableClient = Omit<PinnedClient, "id" | "name"> & {
    name?: string | null;
};

export const CLIENT_PIN_LIMIT = 20;

const STORAGE_PREFIX = "client-view-pins:";
const EMPTY: PinnedClient[] = [];
const listeners = new Set<() => void>();
/** The parsed list per key: `useSyncExternalStore` needs the same array while nothing changed. */
const cache = new Map<string, { raw: string | null; pins: PinnedClient[] }>();

function isPin(value: unknown): value is PinnedClient {
    if (!value || typeof value !== "object") return false;
    const pin = value as Record<string, unknown>;
    return typeof pin.id === "string" && pin.id !== "" && typeof pin.name === "string";
}

function read(key: string): PinnedClient[] {
    let raw: string | null;
    try {
        raw = window.localStorage.getItem(key);
    } catch {
        // Storage is blocked: the pins live in memory for this tab.
        return cache.get(key)?.pins ?? EMPTY;
    }
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.pins;

    let pins = EMPTY;
    if (raw) {
        try {
            const parsed: unknown = JSON.parse(raw);
            if (Array.isArray(parsed)) pins = parsed.filter(isPin);
        } catch {
            pins = EMPTY;
        }
    }
    cache.set(key, { raw, pins });
    return pins;
}

function write(key: string, pins: PinnedClient[]) {
    const raw = JSON.stringify(pins);
    cache.set(key, { raw, pins });
    try {
        window.localStorage.setItem(key, raw);
    } catch {
        // Kept in memory only.
    }
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    // Another tab pinned or unpinned a client.
    window.addEventListener("storage", listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
    };
}

function toPin(id: string, client: PinnableClient): PinnedClient {
    return {
        id,
        name: client.name ?? "",
        sid: client.sid ?? null,
        phone: client.phone ?? null,
        pppoe_username: client.pppoe_username ?? null,
        current_address: client.current_address ?? null,
        status: client.status ?? null,
    };
}

/** Pins kept in this browser: for a login without a staff profile, which has no account to save them on. */
function useLocalClientPins() {
    const { profile } = useProfile();
    const key = `${STORAGE_PREFIX}${profile?.id ?? "guest"}`;

    const pins = useSyncExternalStore(
        subscribe,
        () => read(key),
        () => EMPTY,
    );

    const isPinned = useCallback((id: string) => pins.some((pin) => pin.id === id), [pins]);

    /** Adds the client. False when the list is full. */
    const pin = useCallback(
        (id: string, client: PinnableClient): boolean => {
            const current = read(key);
            if (current.some((item) => item.id === id)) return true;
            if (current.length >= CLIENT_PIN_LIMIT) return false;
            write(key, [toPin(id, client), ...current]);
            return true;
        },
        [key],
    );

    const unpin = useCallback(
        (id: string) => {
            const current = read(key);
            if (current.some((item) => item.id === id))
                write(
                    key,
                    current.filter((item) => item.id !== id),
                );
        },
        [key],
    );

    const clear = useCallback(() => write(key, []), [key]);

    /** A pinned client was loaded: keep its name, phone and status in the list up to date. */
    const refresh = useCallback(
        (id: string, client: PinnableClient) => {
            const current = read(key);
            const index = current.findIndex((item) => item.id === id);
            if (index === -1) return;
            const next = toPin(id, client);
            if (JSON.stringify(current[index]) === JSON.stringify(next)) return;
            write(
                key,
                current.map((item, position) => (position === index ? next : item)),
            );
        },
        [key],
    );

    return useMemo(
        () => ({ pins, isPinned, pin, unpin, clear, refresh }),
        [pins, isPinned, pin, unpin, clear, refresh],
    );
}

/**
 * Clients the signed-in user pinned in the client view search, newest first.
 * Saved on the staff account, so they follow the user to another computer; they come with the page's
 * first request, so showing them costs nothing.
 */
export function useClientPins() {
    const local = useLocalClientPins();
    const { settings, save, canSave } = useClientViewSettings();
    const pins = settings.pinned_clients;

    const isPinned = useCallback((id: string) => pins.some((pin) => pin.id === id), [pins]);

    const pin = useCallback(
        (id: string, client: PinnableClient): boolean => {
            if (pins.some((item) => item.id === id)) return true;
            if (pins.length >= CLIENT_PIN_LIMIT) return false;
            void save({ pinned_clients: [toPin(id, client), ...pins] });
            return true;
        },
        [pins, save],
    );

    const unpin = useCallback(
        (id: string) => {
            if (pins.some((item) => item.id === id))
                void save({ pinned_clients: pins.filter((item) => item.id !== id) });
        },
        [pins, save],
    );

    const clear = useCallback(() => {
        if (pins.length > 0) void save({ pinned_clients: [] });
    }, [pins, save]);

    // The API sends each pin's name, phone and status fresh with every page load.
    const refresh = useCallback(() => undefined, []);

    const account = useMemo(
        () => ({
            pins,
            isPinned,
            pin,
            unpin,
            clear,
            refresh: refresh as (id: string, client: PinnableClient) => void,
        }),
        [pins, isPinned, pin, unpin, clear, refresh],
    );

    return canSave ? account : local;
}
