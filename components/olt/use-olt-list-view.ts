"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useSafeProfile } from "@/context/app-provider";

export type OltListView = "list" | "grid";

const STORAGE_PREFIX = "olt-list-view:";
const listeners = new Set<() => void>();
/** Used when storage is blocked: the choice lasts for this tab. */
const memory = new Map<string, OltListView>();

function read(key: string): OltListView {
    try {
        return window.localStorage.getItem(key) === "grid" ? "grid" : "list";
    } catch {
        return memory.get(key) ?? "list";
    }
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    // Another tab switched the view.
    window.addEventListener("storage", listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
    };
}

/**
 * The OLT list's view: table ("list", the default) or cards ("grid"). Kept in this browser for the
 * signed-in account, so each staff member keeps their own choice.
 */
export function useOltListView(): [OltListView, (view: OltListView) => void] {
    const accountId = useSafeProfile()?.profile?.id ?? "guest";
    const key = `${STORAGE_PREFIX}${accountId}`;
    const view = useSyncExternalStore(subscribe, () => read(key), () => "list" as const);

    const setView = useCallback(
        (next: OltListView) => {
            memory.set(key, next);
            try {
                window.localStorage.setItem(key, next);
            } catch {
                // Kept in memory only.
            }
            listeners.forEach((listener) => listener());
        },
        [key],
    );

    return [view, setView];
}
