import { useSettings } from "@/context/app-provider";

/** Only an Admin or a Super Admin may lock or unlock a client. */
export function useCanLockClients(): boolean {
    const { settings } = useSettings();
    return (settings.roles ?? []).some((role) => role === "Admin" || role === "Super Admin");
}
