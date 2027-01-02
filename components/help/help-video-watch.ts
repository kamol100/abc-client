"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

/** Reports start once this many distinct seconds have played, so an accidental click is not a view. */
export const MIN_REPORTED_SECONDS = 3;
/** While a video plays, the running total is sent this often (ms). Pause, end and leaving the page send at once. */
export const REPORT_EVERY_MS = 15_000;

/** Two playing samples this close (seconds of video) mean it played in between; a bigger jump is a seek. */
const MAX_PLAYED_GAP = 3;

/**
 * Distinct seconds of a video that actually played. Only samples taken while the video plays count,
 * and each second of the video counts once, so pausing, seeking and replaying a part add nothing.
 * Seconds between two close playing samples count too, for a player that reports less than once a second.
 */
export class WatchCounter {
  private readonly seconds = new Set<number>();
  private duration: number | null = null;
  private last: number | null = null;

  sample(currentTime: number, playing: boolean, duration?: number): void {
    if (duration !== undefined && Number.isFinite(duration) && duration > 0) this.duration = Math.round(duration);
    if (!playing || !Number.isFinite(currentTime) || currentTime < 0) {
      this.last = null;
      return;
    }
    const now = Math.floor(currentTime);
    const from = this.last !== null && now > this.last && now - this.last <= MAX_PLAYED_GAP ? this.last + 1 : now;
    for (let second = from; second <= now; second++) this.seconds.add(second);
    this.last = now;
  }

  get watched(): number {
    return this.seconds.size;
  }

  get durationSeconds(): number | null {
    return this.duration;
  }
}

/** The same-origin route that adds the sign-in token and forwards the report to the API. */
export function helpVideoWatchUrl(articleId: string): string {
  return `/api/help/video/${encodeURIComponent(articleId)}/watch`;
}

/** A random UUID v4. randomUUID() exists only on https; getRandomValues() works on plain http too. */
export function newViewKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Tracks one visit to a help video for the platform's tutorial statistics. Feed it player samples
 * with `sample`; call `flush` on pause and end. It sends the running total every 15 seconds while
 * playing, and once more when the page is hidden or the player goes away. Failures are ignored:
 * the statistics must never get in the way of watching.
 */
export function useHelpVideoWatch(articleId: string) {
  const counter = useRef(new WatchCounter());
  const viewKey = useRef<string | null>(null);
  const sent = useRef(0);
  const lastSentAt = useRef(0);

  const flush = useCallback(() => {
    const watched = counter.current.watched;
    if (watched < MIN_REPORTED_SECONDS || watched === sent.current) return;
    viewKey.current ??= newViewKey();
    sent.current = watched;
    lastSentAt.current = Date.now();
    void fetch(helpVideoWatchUrl(articleId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        view_key: viewKey.current,
        watched_seconds: watched,
        duration_seconds: counter.current.durationSeconds,
      }),
      // Lets the last report finish while the page unloads.
      keepalive: true,
    }).catch(() => undefined);
  }, [articleId]);

  const sample = useCallback((currentTime: number, playing: boolean, duration?: number) => {
    counter.current.sample(currentTime, playing, duration);
    if (playing && Date.now() - lastSentAt.current >= REPORT_EVERY_MS) flush();
  }, [flush]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return { sample, flush };
}

/** What the YouTube player posts to the page once it has been asked to ("listening"). */
type YouTubeInfo = { currentTime?: number; playerState?: number; duration?: number };

const YOUTUBE_ORIGIN = "https://www.youtube-nocookie.com";
const YOUTUBE_PLAYING = 1;

/** The embed address with the player's message channel on, so the page can read the playing time. */
export function withYouTubeMessages(src: string): string {
  const url = new URL(src);
  url.searchParams.set("enablejsapi", "1");
  return url.toString();
}

/**
 * Reads a YouTube embed's playing time through its message channel (no script is loaded from
 * YouTube): the page asks the frame to report, and the frame posts its state while it plays.
 */
export function useYouTubeWatch(
  frame: RefObject<HTMLIFrameElement | null>,
  enabled: boolean,
  sample: (currentTime: number, playing: boolean, duration?: number) => void,
  flush: () => void,
) {
  useEffect(() => {
    const element = frame.current;
    if (!enabled || !element) return;
    let playing = false;
    let heard = false;
    let currentTime = 0;
    let duration: number | undefined;
    const ask = () => element.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), YOUTUBE_ORIGIN);
    // The frame may not be ready for the first request; ask again for about 10 seconds after it loads.
    let retry: number | undefined;
    const start = () => {
      window.clearInterval(retry);
      let tries = 0;
      ask();
      retry = window.setInterval(() => {
        if (heard || ++tries > 10) window.clearInterval(retry);
        else ask();
      }, 1000);
    };
    element.addEventListener("load", start);
    start();

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE_ORIGIN || event.source !== element.contentWindow || typeof event.data !== "string") return;
      let message: { event?: string; info?: YouTubeInfo };
      try {
        message = JSON.parse(event.data) as { event?: string; info?: YouTubeInfo };
      } catch {
        return;
      }
      const info = message.info;
      if (!info || (message.event !== "infoDelivery" && message.event !== "initialDelivery")) return;
      heard = true;
      if (typeof info.duration === "number") duration = info.duration;
      if (typeof info.playerState === "number") {
        const wasPlaying = playing;
        playing = info.playerState === YOUTUBE_PLAYING;
        if (wasPlaying && !playing) flush();
      }
      if (typeof info.currentTime === "number") currentTime = info.currentTime;
      sample(currentTime, playing, duration);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.clearInterval(retry);
      element.removeEventListener("load", start);
      window.removeEventListener("message", onMessage);
    };
  }, [frame, enabled, sample, flush]);
}
