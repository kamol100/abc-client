import { afterEach, describe, expect, it, vi } from "vitest";
import { marginWheelTarget, wheelDeltaPixels } from "@/lib/margin-wheel";

/** A box jsdom treats as scrollable: content taller than the box, `overflow-y: auto`. */
function scrollBox(scrollTop = 0): HTMLDivElement {
    const box = document.createElement("div");
    box.style.overflowY = "auto";
    Object.defineProperty(box, "scrollHeight", { value: 1000, configurable: true });
    Object.defineProperty(box, "clientHeight", { value: 400, configurable: true });
    box.scrollTop = scrollTop;
    return box;
}

/** A page area with an empty margin and a centred form box that scrolls by itself. */
function page(formScrollTop = 0) {
    const root = document.createElement("div");
    const margin = document.createElement("div");
    const form = scrollBox(formScrollTop);
    const field = document.createElement("input");
    form.appendChild(field);
    root.append(margin, form);
    document.body.appendChild(root);
    root.getBoundingClientRect = () => ({ left: 0, width: 1200, top: 0, height: 800 }) as DOMRect;
    // The middle of the page, at any height, is the form.
    document.elementFromPoint = vi.fn(() => field);
    return { root, margin, form, field };
}

function wheel(target: Element, deltaY: number, extra: Partial<WheelEvent> = {}) {
    return { target, clientY: 300, deltaX: 0, deltaY, ctrlKey: false, ...extra } as WheelEvent;
}

describe("margin wheel", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    // ফর্মের বাইরের খালি জায়গায় হুইল ঘোরালে মাঝখানের স্ক্রল হওয়া ফর্মটি বেছে নেওয়া হয়।
    it("Page margin wheel: scroll the centred form when the wheel is over the empty margin", () => {
        const { root, margin, form } = page();

        expect(marginWheelTarget(wheel(margin, 100), root)).toBe(form);
    });

    // ফর্মের ভেতরে হুইল ঘোরালে ব্রাউজার নিজেই স্ক্রল করে, তাই এখানে আর কিছু করা হয় না।
    it("Page margin wheel: leave the wheel to the browser when it is already over the scrolling form", () => {
        const { root, field } = page();

        expect(marginWheelTarget(wheel(field, 100), root)).toBeNull();
    });

    // ফর্ম একদম উপরে থাকলে উপরের দিকে হুইল ঘোরালে কিছু স্ক্রল হয় না; নিচে থাকলে উপরের দিকে হয়।
    it("Page margin wheel: scroll up only when the form is not already at the top", () => {
        const atTop = page(0);
        expect(marginWheelTarget(wheel(atTop.margin, -100), atTop.root)).toBeNull();
        document.body.innerHTML = "";

        const scrolled = page(200);
        expect(marginWheelTarget(wheel(scrolled.margin, -100), scrolled.root)).toBe(scrolled.form);
    });

    // Ctrl চেপে জুম বা পাশাপাশি স্ক্রল ব্রাউজারের হাতেই থাকে।
    it("Page margin wheel: ignore pinch zoom and sideways scrolling", () => {
        const { root, margin } = page();

        expect(marginWheelTarget(wheel(margin, 100, { ctrlKey: true }), root)).toBeNull();
        expect(marginWheelTarget(wheel(margin, 10, { deltaX: 80 }), root)).toBeNull();
    });

    // লাইন বা পৃষ্ঠা হিসেবে আসা হুইলের মান পিক্সেলে বদলানো হয়।
    it("Page margin wheel: turn line and page wheel steps into pixels", () => {
        expect(wheelDeltaPixels({ deltaY: 3, deltaMode: 0 }, 400)).toBe(3);
        expect(wheelDeltaPixels({ deltaY: 3, deltaMode: 1 }, 400)).toBe(48);
        expect(wheelDeltaPixels({ deltaY: 1, deltaMode: 2 }, 400)).toBe(400);
    });
});
