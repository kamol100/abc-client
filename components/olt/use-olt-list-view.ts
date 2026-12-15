"use client";

import { useCallback, useState } from "react";
import { useOptionalSettings } from "@/context/app-provider";

export type OltListView = "list" | "grid";

/** The company setting (OLT settings): how the OLT list opens for every staff member. */
export const OLT_DEFAULT_VIEW_KEY = "olt_default_view";

/** The saved view, or "list" when nothing (or an unknown value) is saved. */
export function toOltListView(raw: unknown): OltListView {
    return raw === "grid" ? "grid" : "list";
}

/**
 * The OLT list's view: table ("list") or cards ("grid"). It opens in the company's default view; the
 * page's button switches it for this visit only. Saving a new default (⚙ on the page) shows it at once.
 */
export function useOltListView(): [OltListView, (view: OltListView) => void] {
    const saved = toOltListView(useOptionalSettings()?.[OLT_DEFAULT_VIEW_KEY]);
    // The visit's choice counts only while the default it was made against is still the saved one;
    // a newly saved default drops it (adjusting state while rendering, not in an effect: no extra frame).
    const [choice, setChoice] = useState<{ from: OltListView; view: OltListView } | null>(null);
    if (choice && choice.from !== saved) setChoice(null);
    const view = choice && choice.from === saved ? choice.view : saved;

    const setView = useCallback((next: OltListView) => setChoice({ from: saved, view: next }), [saved]);

    return [view, setView];
}
