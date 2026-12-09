import { signOutStaff } from "@/lib/auth/staff-sign-out";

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
