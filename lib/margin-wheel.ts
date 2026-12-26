/**
 * Wheel scrolling over the empty side margins of a page.
 *
 * Many pages centre a narrower box (`mx-auto md:w-3/4`, `max-w-6xl`) and that box is what
 * scrolls, so its scroll bar stays beside the content. A wheel over the margins beside it
 * hits nothing that can scroll and the page would not move. These helpers find the box
 * the wheel should have moved: the scrollable one under the middle of the page, at the
 * height of the pointer.
 */

const SCROLLABLE_OVERFLOW = new Set(["auto", "scroll", "overlay"]);

/** Pixels a wheel event asks to move vertically, whatever unit the device reports in. */
export function wheelDeltaPixels(event: Pick<WheelEvent, "deltaY" | "deltaMode">, pageHeight: number): number {
    if (event.deltaMode === 1) return event.deltaY * 16; // lines
    if (event.deltaMode === 2) return event.deltaY * pageHeight; // pages
    return event.deltaY;
}

/** Whether this element scrolls vertically and still has room in the direction of `deltaY`. */
export function canScrollVertically(element: Element, deltaY: number): boolean {
    if (!(element instanceof HTMLElement) || deltaY === 0) return false;
    if (element.scrollHeight <= element.clientHeight) return false;
    if (!SCROLLABLE_OVERFLOW.has(getComputedStyle(element).overflowY)) return false;
    if (deltaY > 0) return element.scrollTop + element.clientHeight < element.scrollHeight - 1;
    return element.scrollTop > 0;
}

/** The nearest element from `start` up to and including `root` that can scroll by `deltaY`. */
export function scrollableAncestor(start: Element | null, root: Element, deltaY: number): HTMLElement | null {
    for (let element = start; element && root.contains(element); element = element.parentElement) {
        if (canScrollVertically(element, deltaY)) return element as HTMLElement;
        if (element === root) break;
    }
    return null;
}

/**
 * The box a wheel over the page margin should scroll, or null when the wheel already
 * scrolls something or nothing in the middle of the page can move.
 */
export function marginWheelTarget(
    event: Pick<WheelEvent, "target" | "clientY" | "deltaX" | "deltaY" | "ctrlKey">,
    root: HTMLElement,
): HTMLElement | null {
    // Pinch zoom and sideways scrolling are left to the browser.
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return null;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || scrollableAncestor(target, root, event.deltaY)) return null;

    const rect = root.getBoundingClientRect();
    const middle = document.elementFromPoint(rect.left + rect.width / 2, event.clientY);
    return scrollableAncestor(middle, root, event.deltaY);
}
