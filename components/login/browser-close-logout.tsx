"use client";

import { useEffect, useState } from "react";
import { readSetting } from "@/components/settings/core/values";
import { useSetting } from "@/context/app-provider";
import { signOutStaff } from "@/lib/auth/staff-sign-out";
import { ADMIN_LOGIN_PATH } from "@/lib/auth/routes";
import { anotherStaffTabIsOpen, holdStaffTab, isStaffTabMarked } from "@/lib/auth/staff-tab-presence";

/** Ends the staff session and opens the staff login. */
async function logOut(): Promise<void> {
  try {
    await signOutStaff();
    window.location.assign(new URL(ADMIN_LOGIN_PATH, window.location.origin).toString());
  } catch {
    // The server action did not answer: this route drops the session cookies with a plain request.
    window.location.assign("/api/session-expired");
  }
}

/**
 * The "log out when the browser is closed" setting (General settings), staff only.
 *
 * Every staff tab shows the others it is open, whatever the setting, so a tab opened
 * before the setting was switched on still counts. With the setting on, a tab that was
 * not signed in itself and finds no other staff tab open logs out: every tab was closed
 * since the sign-in (see lib/auth/staff-tab-presence.ts).
 */
export function BrowserCloseLogout() {
  const enabled = readSetting("logout_on_browser_close", useSetting("logout_on_browser_close")) === true;
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!enabled || isStaffTabMarked()) return holdStaffTab();

    let cancelled = false;
    let release: (() => void) | undefined;
    setChecking(true);
    void anotherStaffTabIsOpen().then((open) => {
      if (cancelled) return;
      if (!open) return logOut();
      release = holdStaffTab();
      setChecking(false);
    });

    return () => {
      cancelled = true;
      release?.();
    };
  }, [enabled]);

  // Covers the page while the check runs, so a session that is about to end shows no data.
  return checking ? <div aria-hidden className="fixed inset-0 z-[100] bg-background" /> : null;
}
