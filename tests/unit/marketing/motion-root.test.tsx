import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MotionRoot from "@/components/marketing/motion-root";

let pathname = "/home";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

/** Stands in for the browser's observer: remembers what it watches and lets a test scroll an element into view. */
class FakeObserver {
  static latest: FakeObserver | null = null;
  watched = new Set<Element>();
  disconnected = false;

  constructor(private readonly report: (entries: { isIntersecting: boolean; target: Element }[]) => void) {
    FakeObserver.latest = this;
  }

  observe(el: Element) {
    this.watched.add(el);
  }

  unobserve(el: Element) {
    this.watched.delete(el);
  }

  disconnect() {
    this.disconnected = true;
    this.watched.clear();
  }

  /** The element comes into view; an observer that is not watching it reports nothing. */
  scrollIntoView(el: Element) {
    if (this.watched.has(el)) this.report([{ isIntersecting: true, target: el }]);
  }
}

/** A marketing page above a footer that the layout keeps across pages. */
function Site({ page }: { page: string }) {
  return (
    <>
      <div className="mkt-page" key={page}>
        <h2>{page}</h2>
      </div>
      <footer className="mkt-foot">
        <h2>Pages</h2>
        <ul>
          <li>Pricing</li>
        </ul>
        <p>Copyright</p>
      </footer>
      <MotionRoot />
    </>
  );
}

const footerParts = () => [...document.querySelectorAll<HTMLElement>(".mkt-foot h2, .mkt-foot li, .mkt-foot p")];

/** Where the footer sits: below the screen until a test scrolls down to it. */
let footerTop = 5000;

beforeEach(() => {
  pathname = "/home";
  footerTop = 5000;
  FakeObserver.latest = null;
  document.documentElement.className = "";
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    run(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return { top: this.closest(".mkt-foot") ? footerTop : 0 } as DOMRect;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Marketing scroll reveal", () => {
  // প্রথম পেজে ফুটার পর্যন্ত স্ক্রল না করে অন্য পেজে গেলে ফুটারের লেখা আবার নজরে রাখা হয় এবং স্ক্রল করলে দেখা যায় কি না যাচাই করি।
  it("Footer after moving to another page without scrolling to it: its parts are watched again and show when scrolled into view", () => {
    const view = render(<Site page="home" />);
    const parts = footerParts();
    expect(parts).toHaveLength(3);
    for (const el of parts) {
      expect(el.hasAttribute("data-rv"), "tagged for reveal on the first page").toBe(true);
      expect(el.hasAttribute("data-rv-in"), "still hidden: the footer is below the screen").toBe(false);
    }
    const first = FakeObserver.latest!;

    pathname = "/pricing";
    view.rerender(<Site page="pricing" />);
    const second = FakeObserver.latest!;
    expect(second, "a page change starts a new observer").not.toBe(first);
    expect(first.disconnected).toBe(true);
    expect(footerParts(), "the footer is the same element on the next page").toEqual(parts);
    for (const el of parts) {
      expect(second.watched.has(el), "the new observer watches the footer part left hidden").toBe(true);
    }

    act(() => {
      for (const el of parts) second.scrollIntoView(el);
    });
    for (const el of parts) expect(el.hasAttribute("data-rv-in")).toBe(true);
  });

  // অবজার্ভার না ধরলেও (দ্রুত স্ক্রল) পেজ বদলের পর স্ক্রল করলে ফুটারের লুকানো অংশ দেখা যায় কি না যাচাই করি।
  it("Footer after moving to another page - fast scroll the observer misses: the parts already on screen are shown", () => {
    const view = render(<Site page="home" />);
    pathname = "/pricing";
    view.rerender(<Site page="pricing" />);
    const parts = footerParts();
    for (const el of parts) expect(el.hasAttribute("data-rv-in")).toBe(false);

    footerTop = 100;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    for (const el of parts) expect(el.hasAttribute("data-rv-in")).toBe(true);
  });

  // আগের পেজে দেখা হয়ে যাওয়া ফুটার পেজ বদলের পরেও দেখা থাকে এবং আবার নজরে রাখা হয় না, তা যাচাই করি।
  it("Footer already shown on the first page: it stays shown on the next page and is not watched again", () => {
    const view = render(<Site page="home" />);
    const parts = footerParts();
    act(() => {
      for (const el of parts) FakeObserver.latest!.scrollIntoView(el);
    });
    for (const el of parts) expect(el.hasAttribute("data-rv-in")).toBe(true);

    pathname = "/pricing";
    view.rerender(<Site page="pricing" />);
    for (const el of parts) {
      expect(el.hasAttribute("data-rv-in")).toBe(true);
      expect(FakeObserver.latest!.watched.has(el)).toBe(false);
    }
  });
});
