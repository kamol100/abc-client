"use client";

import { forgetNoticePopups } from "@/lib/notices/popup-memory";
import { adminLogout } from "@/lib/actions";
import { clearImpersonationStorage } from "@/lib/auth/impersonation-storage";
import { ADMIN_LOGIN_PATH } from "@/lib/auth/routes";

/** Ends the staff session: what the browser kept for it goes first, then the server session. */
export async function signOutStaff(): Promise<void> {
  forgetNoticePopups();
  clearImpersonationStorage();
  await adminLogout();
}

/** Ends the staff session and opens the staff login. */
export async function logOutStaffToLogin(): Promise<void> {
  try {
    await signOutStaff();
    window.location.assign(new URL(ADMIN_LOGIN_PATH, window.location.origin).toString());
  } catch {
    // The server action did not answer: this route drops the session cookies with a plain request.
    window.location.assign("/api/session-expired");
  }
}
