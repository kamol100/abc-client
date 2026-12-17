import { signOutStaff } from "@/lib/auth/staff-sign-out";
import type { Profile } from "@/types/app";

/**
 * The name to show for the signed-in person: their staff name. The API keeps
 * the login name equal to it, so a login without a staff record shows that.
 */
export function profileDisplayName(
  profile?: Pick<Profile, "name" | "staff"> | null,
): string {
  const staffName = profile?.staff?.name?.trim();
  return staffName || profile?.name?.trim() || "";
}

export function getProfileInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export async function runAdminProfileLogout(): Promise<void> {
  const loginUrl = new URL("/admin", window.location.origin).toString();
  await signOutStaff();
  window.location.assign(loginUrl);
}
