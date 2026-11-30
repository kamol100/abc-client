"use client";

import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useState } from "react";

/** The page counts as loaded once no request has been running for this long. */
const QUIET_MS = 400;
/** A page that never goes quiet (constant polling) still counts as loaded after this long. */
const MAX_WAIT_MS = 10_000;

/**
 * False while the page loads its data, true once every request has finished, and
 * then true for good. For data that is nice to have (a badge count) and must not
 * compete with the page's own requests.
 */
export default function usePageSettled(): boolean {
    const fetching = useIsFetching();
    const [settled, setSettled] = useState(false);

    useEffect(() => {
        if (settled || fetching > 0) return;
        const timer = window.setTimeout(() => setSettled(true), QUIET_MS);
        return () => window.clearTimeout(timer);
    }, [fetching, settled]);

    useEffect(() => {
        const timer = window.setTimeout(() => setSettled(true), MAX_WAIT_MS);
        return () => window.clearTimeout(timer);
    }, []);

    return settled;
}
