"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Lets a table toolbar give up room in steps when its one row no longer fits.
 *
 * Put `anchorRef` on any element inside the toolbar's start slot (the title).
 * `level` starts at 0 (everything in full). While the row is wider than the
 * toolbar, the level goes up one step at a time, up to `maxLevel`; the page
 * draws each level a little narrower. When the toolbar is again wide enough for
 * the level before, it goes back. The row is measured before the browser paints,
 * so the steps in between are never seen.
 *
 * Centering only costs the first step: when a wide title pushes the center slot
 * to the right of the middle, level 0 goes to 1 (the title gives up its room).
 * A center that is off the middle because the actions on the right are wide is
 * left as it is; making the center narrower would not use the free room anyway.
 *
 * `resetKey` is anything that changes when the toolbar's content changes (loading,
 * totals, count). The fit is then worked out again from level 0.
 */
export function useToolbarFit(maxLevel: number, resetKey?: unknown) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [level, setLevel] = useState(0);
  // The row width each level needed when it did not fit.
  const needs = useRef<number[]>([]);

  useLayoutEffect(() => {
    needs.current = [];
    setLevel(0);
  }, [resetKey]);

  useLayoutEffect(() => {
    const row = anchor?.closest<HTMLElement>('[data-toolbar-slot="start"]')?.parentElement;
    if (!row) return;

    const check = () => {
      const width = row.clientWidth;
      // How far the center slot sits to the right of the row's middle. Each side
      // of the centered grid is at least as wide as its content, so a title wider
      // than the actions pushes the center to the right.
      const center = row.querySelector<HTMLElement>(':scope > [data-toolbar-slot="center"]');
      let offset = 0;
      if (center) {
        const r = row.getBoundingClientRect();
        const c = center.getBoundingClientRect();
        offset = c.left + c.width / 2 - (r.left + r.width / 2);
      }
      const overflow = row.scrollWidth > width + 1;
      // Only the title step (0 → 1) can fix a center pushed by the title.
      const pushedByTitle = level === 0 && offset > 1;
      if (overflow || pushedByTitle) {
        if (level < maxLevel) {
          // Centering needs twice the offset more room than this level had.
          needs.current[level] = Math.max(row.scrollWidth, width + 2 * Math.max(0, offset));
          setLevel(level + 1);
        }
        return;
      }
      const need = needs.current[level - 1];
      if (level > 0 && need !== undefined && width >= need) setLevel(level - 1);
    };

    check();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(check);
    observer.observe(row);
    for (const slot of Array.from(row.children)) observer.observe(slot);
    return () => observer.disconnect();
  }, [anchor, level, maxLevel, resetKey]);

  return { level, anchorRef: setAnchor };
}
