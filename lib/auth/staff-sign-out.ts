"use client";

import { forgetNoticePopups } from "@/lib/notices/popup-memory";
import { adminLogout } from "@/lib/actions";
import { clearImpersonationStorage } from "@/lib/auth/impersonation-storage";

/** Ends the staff session: what the browser kept for it goes first, then the server session. */
export async function signOutStaff(): Promise<void> {
  forgetNoticePopups();
  clearImpersonationStorage();
  await adminLogout();
}
