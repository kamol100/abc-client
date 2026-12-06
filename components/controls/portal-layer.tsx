"use client";

import { createContext, useContext, type ReactNode } from "react";

export type PortalLayer = {
    /** Where popovers opened inside render, instead of document.body. */
    container: HTMLElement | null;
    /** Stacking class for popovers in that container (above what it already holds). */
    className?: string;
};

const PortalLayerContext = createContext<PortalLayer | null>(null);

/**
 * Makes popovers opened inside a region render inside it. Needed where body is
 * not shown or sits underneath: an element in the browser's full screen shows
 * only its own children, and a region covering the window is above body's popovers.
 */
export function PortalLayerProvider({ value, children }: { value: PortalLayer; children: ReactNode }) {
    return <PortalLayerContext.Provider value={value}>{children}</PortalLayerContext.Provider>;
}

/** The nearest region's layer, or null for the page (document.body). */
export function usePortalLayer(): PortalLayer | null {
    return useContext(PortalLayerContext);
}
