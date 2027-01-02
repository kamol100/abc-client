import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MIN_REPORTED_SECONDS,
  WatchCounter,
  helpVideoWatchUrl,
  newViewKey,
  useHelpVideoWatch,
  withYouTubeMessages,
} from "@/components/help/help-video-watch";
import { formatWatchTime } from "@/components/help/admin/video-stats-format";

function played(counter: WatchCounter, from: number, to: number, step = 0.25) {
  for (let time = from; time <= to; time += step) counter.sample(time, true, 120);
}

describe("Help video watch time", () => {
  // ভিডিও চলার সময়ের সেকেন্ডই গোনা হয়: থামানো, সামনে টানা ও আবার দেখা অংশ দুবার গোনা হয় না কিনা যাচাই।
  it("Watch counter: counts each played second once and ignores pauses, seeks and replays", () => {
    const counter = new WatchCounter();
    played(counter, 0, 9.9);
    expect(counter.watched).toBe(10);

    counter.sample(50, false); // scrubbing while paused
    played(counter, 0, 9.9); // replay of the same part
    expect(counter.watched).toBe(10);

    counter.sample(60, true); // seek forward while playing: only the second it lands on
    expect(counter.watched).toBe(11);
    expect(counter.durationSeconds).toBe(120);
  });

  // যে প্লেয়ার (YouTube) এক সেকেন্ডের কম ঘন ঘন সময় জানায়, তার মাঝের সেকেন্ডগুলোও গোনা হয় কিনা যাচাই।
  it("Watch counter: fills the seconds between two close playing samples", () => {
    const counter = new WatchCounter();
    counter.sample(10, true);
    counter.sample(12.5, true);
    counter.sample(15, true);
    expect(counter.watched).toBe(6);
  });

  // দেখার সময় সেকেন্ড/মিনিট/ঘণ্টায় অনুবাদ কী দিয়ে দেখানো হয় কিনা যাচাই।
  it("Watch time format: shows seconds, minutes and hours with translated units", () => {
    const t = (key: string, values?: Record<string, number>) => `${key} ${JSON.stringify(values)}`;
    expect(formatWatchTime(45, t)).toBe('help.stats.time.seconds {"seconds":45}');
    expect(formatWatchTime(270, t)).toBe('help.stats.time.minutes_seconds {"minutes":4,"seconds":30}');
    expect(formatWatchTime(7500, t)).toBe('help.stats.time.hours_minutes {"hours":2,"minutes":5}');
  });

  // http সাইটে randomUUID না থাকলেও বৈধ UUID তৈরি হয়, আর YouTube ঠিকানায় বার্তার চ্যানেল চালু হয় কিনা যাচাই।
  it("View key and YouTube address: makes a UUID without randomUUID and turns on the player messages", () => {
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      expect(newViewKey()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
    }
    expect(withYouTubeMessages("https://www.youtube-nocookie.com/embed/abc?rel=0")).toBe("https://www.youtube-nocookie.com/embed/abc?rel=0&enablejsapi=1");
  });
});

describe("Help video watch reports", () => {
  const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));

  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  // ৩ সেকেন্ডের কম দেখলে কিছু পাঠানো হয় না; থামালে মোট সেকেন্ড, দৈর্ঘ্য ও একই ভিজিট কী পাঠানো হয়, একই মোট দ্বিতীয়বার যায় না, পাতা ছাড়লে শেষ মোট যায় কিনা যাচাই।
  it("Watch reports: sends the running total once past 3 seconds, keeps one visit key and sends again when the player goes away", () => {
    const { result, unmount } = renderHook(() => useHelpVideoWatch("clients.video-create"));
    act(() => {
      result.current.sample(0, true, 90);
      result.current.sample(1, true, 90);
      result.current.flush();
    });
    expect(MIN_REPORTED_SECONDS).toBe(3);
    expect(fetchMock).not.toHaveBeenCalled();

    // The third second sends the first report at once; later samples wait for the 15-second beat.
    act(() => result.current.sample(2, true, 90));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(helpVideoWatchUrl("clients.video-create"));
    expect(url).toBe("/api/help/video/clients.video-create/watch");
    expect(init.keepalive).toBe(true);
    const first = JSON.parse(String(init.body)) as { view_key: string; watched_seconds: number; duration_seconds: number };
    expect(first).toMatchObject({ watched_seconds: 3, duration_seconds: 90 });

    act(() => {
      result.current.sample(3, true, 90);
      result.current.flush(); // pause
      result.current.flush(); // same total: not sent again
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    act(() => result.current.sample(4, true, 90));
    unmount();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const last = JSON.parse(String((fetchMock.mock.calls[2] as unknown as [string, RequestInit])[1].body)) as typeof first;
    expect(last).toMatchObject({ view_key: first.view_key, watched_seconds: 5 });
  });
});
