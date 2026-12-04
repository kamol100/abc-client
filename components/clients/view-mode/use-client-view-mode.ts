"use client";

import { useClientViewSettingsContext, useSettings } from "@/context/app-provider";
import { clientViewModeFromSettings, type ClientViewMode } from "@/components/clients/view-mode/client-view-mode";

/**
 * How "view client" links open for the signed-in user: their own choice (staff profile), else the
 * company's (or reseller's) setting, else the full page.
 */
export function useClientViewMode(): ClientViewMode {
    const { settings } = useSettings();
    const own = useClientViewSettingsContext()?.clientView.open_mode;
    return own ?? clientViewModeFromSettings(settings);
}
