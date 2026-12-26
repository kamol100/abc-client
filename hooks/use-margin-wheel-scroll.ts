import { useEffect, type RefObject } from "react";
import { marginWheelTarget, wheelDeltaPixels } from "@/lib/margin-wheel";

/**
 * Lets the wheel scroll the page from anywhere inside `ref`, also over the empty margins
 * beside a centred box that scrolls by itself. The scroll bar stays where the page put it.
 */
export function useMarginWheelScroll(ref: RefObject<HTMLElement | null>) {
    useEffect(() => {
        const root = ref.current;
        if (!root) return;

        const onWheel = (event: WheelEvent) => {
            if (event.defaultPrevented) return;
            const box = marginWheelTarget(event, root);
            if (!box) return;
            box.scrollBy({ top: wheelDeltaPixels(event, box.clientHeight) });
        };

        // Passive: the browser would not scroll anything here anyway, so nothing is cancelled.
        root.addEventListener("wheel", onWheel, { passive: true });
        return () => root.removeEventListener("wheel", onWheel);
    }, [ref]);
}
