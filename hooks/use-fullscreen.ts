"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type FullscreenState<T extends HTMLElement> = {
  /** Put on the element that fills the screen. */
  ref: RefObject<T | null>;
  /** The element fills the screen (either way below). */
  active: boolean;
  /**
   * The browser has no element full screen here (iPhone Safari), so the element
   * should cover the window itself: the caller adds `fixed inset-0` while this is true.
   */
  overlay: boolean;
  enter: () => void;
  exit: () => void;
  toggle: () => void;
};

/**
 * Shows one element on the whole screen with the browser's Fullscreen API,
 * where Escape exits by itself. Where the API is missing or refused, falls back
 * to covering the window (`overlay`), and Escape exits that too.
 */
export function useFullscreen<T extends HTMLElement>(): FullscreenState<T> {
  const ref = useRef<T>(null);
  const [native, setNative] = useState(false);
  const [overlay, setOverlay] = useState(false);

  useEffect(() => {
    const element = ref.current;
    const onChange = () => setNative(element !== null && document.fullscreenElement === element);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      // Leaving the page while it is full screen.
      if (element !== null && document.fullscreenElement === element) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, []);

  const exit = useCallback(() => {
    setOverlay(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, []);

  const active = native || overlay;

  // Browsers leave their full screen on Escape themselves; this covers the overlay,
  // and browsers or kiosk setups that pass Escape to the page instead.
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") exit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, exit]);

  const enter = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    if (document.fullscreenEnabled && typeof element.requestFullscreen === "function") {
      element.requestFullscreen().catch(() => setOverlay(true));
    } else {
      setOverlay(true);
    }
  }, []);

  const toggle = useCallback(() => (active ? exit() : enter()), [active, enter, exit]);

  return { ref, active, overlay, enter, exit, toggle };
}
