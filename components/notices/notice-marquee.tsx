"use client";

import { cn } from "@/lib/utils";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";

interface NoticeMarqueeProps {
  /** Plain text, used to measure the width and as the tooltip when cut off. */
  text: string;
  /** What is shown; defaults to the text. */
  children?: ReactNode;
  /** Scroll right to left when wider than the room (decision 15). Off: one line cut off with "…". */
  scroll?: boolean;
  /** Told when the text starts or stops being wider than the room. */
  onOverflowChange?: (overflows: boolean) => void;
  className?: string;
}

/**
 * One line of banner text with a fixed height, so nothing below moves. Long text scrolls only
 * when asked to and when the device allows motion; the scrolling pauses on hover, on keyboard
 * focus inside the banner, and on a tap (WCAG 2.2.2).
 */
export function NoticeMarquee({ text, children, scroll = true, onOverflowChange, className }: NoticeMarqueeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [paused, setPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    const update = () => {
      const next = measure.scrollWidth > container.clientWidth;
      setOverflows(next);
      onOverflowChange?.(next);
    };

    update();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => observer.disconnect();
  }, [text, onOverflowChange]);

  const shouldScroll = scroll && overflows && prefersReducedMotion === false;
  const content = children ?? text;

  return (
    <div ref={containerRef} className={cn("relative min-w-0 flex-1 overflow-hidden", className)}>
      <span ref={measureRef} className="invisible absolute whitespace-nowrap" aria-hidden>
        {content}
      </span>
      {shouldScroll ? (
        <div
          data-testid="notice-marquee-track"
          data-paused={paused ? "true" : "false"}
          onClick={() => setPaused((value) => !value)}
          className={cn(
            "flex w-max animate-marquee hover:[animation-play-state:paused] group-focus-within/notice:[animation-play-state:paused] motion-reduce:animate-none",
            paused && "[animation-play-state:paused]",
          )}
        >
          <span className="whitespace-nowrap pr-16">{content}</span>
          <span className="whitespace-nowrap pr-16" aria-hidden>
            {content}
          </span>
        </div>
      ) : (
        <span className="block truncate whitespace-nowrap" title={overflows ? text : undefined}>
          {content}
        </span>
      )}
    </div>
  );
}
