"use client";

import { useEffect } from "react";
import { useFetch } from "@/app/actions";
import { readSetting } from "@/components/settings/core/values";
import { useSetting } from "@/context/app-provider";
import { lastSessionActivity, markSessionActive, sessionIdleExpired } from "@/lib/auth/session-idle";
import { logOutStaffToLogin } from "@/lib/auth/staff-sign-out";

/** What counts as using the app. */
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"] as const;
/** The page writes the time of use at most this often. */
const MARK_EVERY_MS = 1_000;
/** The API is told the app is in use at most this often. */
const REPORT_EVERY_MS = 30_000;

/**
 * The "Session expire time" setting (General settings → Security), staff only.
 *
 * With a time set, the first thing the person does after the app was left unused for longer
 * than that time ends the session and opens the staff login. Until then every use is noted
 * for all tabs and reported to the API, which refuses an idle session by itself: a page that
 * is opened again after the time is over is sent to the login by the layout.
 */
export function IdleLogout() {
  const minutes = Number(readSetting("session_expire_minutes", useSetting("session_expire_minutes"))) || 0;

  useEffect(() => {
    if (minutes <= 0) return;

    let ended = false;
    let lastMark = 0;
    let lastReport = 0;
    let reportTimer: number | undefined;

    const end = () => {
      if (ended) return;
      ended = true;
      window.clearTimeout(reportTimer);
      void logOutStaffToLogin();
    };

    const report = () => {
      lastReport = Date.now();
      void useFetch({ url: "/session/activity", method: "POST" })
        .then((res: { success?: boolean; message?: string } | null) => {
          // The API already ended this session (it was idle too long, or the time was made shorter).
          if (res?.success !== true && res?.message === "Unauthenticated.") end();
        })
        .catch(() => {});
    };

    const onActivity = () => {
      if (ended) return;
      const now = Date.now();
      if (now - lastMark < MARK_EVERY_MS) return;

      if (sessionIdleExpired(lastSessionActivity(), minutes, now)) return end();

      lastMark = now;
      markSessionActive(now);
      if (now - lastReport >= REPORT_EVERY_MS) {
        report();
      } else if (reportTimer === undefined) {
        // Use after the last report is still reported, once the wait is over.
        reportTimer = window.setTimeout(() => {
          reportTimer = undefined;
          report();
        }, REPORT_EVERY_MS - (now - lastReport));
      }
    };

    // A page opened after the time is over ends at once; one whose last use is not known starts counting now.
    if (sessionIdleExpired(lastSessionActivity(), minutes)) {
      end();
      return;
    }
    if (lastSessionActivity() === null) markSessionActive();

    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, onActivity, { capture: true, passive: true });
    return () => {
      window.clearTimeout(reportTimer);
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, onActivity, { capture: true });
    };
  }, [minutes]);

  return null;
}
