import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useToolbarFit } from "@/components/data-table/toolbar/use-toolbar-fit";

const MAX_LEVEL = 4;
const ROW_WIDTH = 1000;

function Harness() {
    const { level, anchorRef } = useToolbarFit(MAX_LEVEL);
    return (
        <div data-testid="row">
            <div data-toolbar-slot="start">
                <span ref={anchorRef}>title</span>
            </div>
            <div data-toolbar-slot="center">totals</div>
            <output data-testid="level">{level}</output>
        </div>
    );
}

const rect = (left: number, width: number) => ({ left, width }) as DOMRect;

/**
 * jsdom has no layout, so the row geometry is given here.
 * `centerLeft`: where the 200px center slot starts at each level.
 * `scrollWidth`: the content width of the row at each level.
 */
function mockGeometry(centerLeft: (level: number) => number, scrollWidth: (level: number) => number = () => ROW_WIDTH) {
    const currentLevel = () => Number(document.querySelector('[data-testid="level"]')?.textContent ?? 0);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(ROW_WIDTH);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(() => scrollWidth(currentLevel()));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        return this.dataset.toolbarSlot === "center" ? rect(centerLeft(currentLevel()), 200) : rect(0, ROW_WIDTH);
    });
}

describe("useToolbarFit", () => {
    afterEach(() => vi.restoreAllMocks());

    // ডান পাশের বাটনগুলো চওড়া হওয়ায় মাঝের অংশ বাঁ দিকে সরে গেলেও, সারিতে জায়গা থাকলে টোটাল চিপ ছোট হয় না বা ভেঙে যায় না কি না যাচাই করি।
    it("Toolbar fit: keeps everything in full when wide actions push the center left and the row still fits", () => {
        mockGeometry(() => 300);
        render(<Harness />);

        expect(screen.getByTestId("level")).toHaveTextContent("0");
    });

    // চওড়া শিরোনাম মাঝের অংশকে ডান দিকে ঠেললে শুধু শিরোনাম ছোট হয় (ধাপ ১), এরপর আর কোনো ধাপ বাড়ে না কি না যাচাই করি।
    it("Toolbar fit: a wide title that pushes the center right costs only the title step", () => {
        // Still a little right of the middle after the title step: the level must stay at 1.
        mockGeometry((level) => (level === 0 ? 500 : 420));
        render(<Harness />);

        expect(screen.getByTestId("level")).toHaveTextContent("1");
    });

    // সারি সত্যিই উপচে পড়লে ধাপ একে একে বাড়ে এবং যে ধাপে জায়গা হয় সেখানে থামে কি না যাচাই করি।
    it("Toolbar fit: steps down one level at a time while the row overflows and stops where it fits", () => {
        mockGeometry(() => 400, (level) => (level < 3 ? 1100 : ROW_WIDTH));
        render(<Harness />);

        expect(screen.getByTestId("level")).toHaveTextContent("3");
    });
});
