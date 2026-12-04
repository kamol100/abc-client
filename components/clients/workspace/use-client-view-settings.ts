"use client";

import { useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
    DEFAULT_CLIENT_VIEW_SETTINGS,
    toClientViewSettings,
    useClientViewSettingsContext,
    useSafeProfile,
} from "@/context/app-provider";
import useApiMutation from "@/hooks/use-api-mutation";
import type { ApiResponse } from "@/hooks/use-api-query";
import type { ClientViewAccountSettings } from "@/types/app";

type SavePayload = {
    client_view: {
        list_layout?: ClientViewAccountSettings["list_layout"];
        button_style?: ClientViewAccountSettings["button_style"];
        /** Null hands the choice back to the company's setting. */
        open_mode?: ClientViewAccountSettings["open_mode"];
        /** Client uuids, in the shown order. */
        pinned_clients?: string[];
    };
};

/** Saves can overlap (two pins in a row): only the answer to the last one is applied. */
let lastSave = 0;

function readClientView(account: unknown): Partial<ClientViewAccountSettings> | null {
    if (!account || typeof account !== "object") return null;
    const settings = (account as { settings?: unknown }).settings;
    if (!settings || typeof settings !== "object") return null;
    const clientView = (settings as { client_view?: unknown }).client_view;
    return clientView && typeof clientView === "object" ? (clientView as Partial<ClientViewAccountSettings>) : null;
}

/**
 * The signed-in user's client view preferences and pinned clients.
 *
 * They arrive with the page's first request (`/user-settings`), so reading them costs nothing.
 * A change shows at once, is saved on the staff account (user meta), and is rolled back if the
 * save fails. A login without a staff profile has nowhere to save: `canSave` is false.
 */
export function useClientViewSettings() {
    const context = useClientViewSettingsContext();
    const profile = useSafeProfile()?.profile;
    const queryClient = useQueryClient();
    const canSave = !!context && !!profile?.staff;
    const settings = context?.clientView ?? DEFAULT_CLIENT_VIEW_SETTINGS;
    const current = useRef(settings);
    current.current = settings;

    const { mutateAsync, isPending } = useApiMutation<unknown, SavePayload>({
        url: "/staff-account/settings",
        method: "PUT",
        defaultErrorMessage: "client.workspace.settings.failed",
    });

    const save = useCallback(
        async (patch: Partial<ClientViewAccountSettings>): Promise<boolean> => {
            if (!context || !canSave) return false;
            const previous = current.current;
            const save = ++lastSave;
            context.setClientView({ ...previous, ...patch });

            const { pinned_clients: pins, ...rest } = patch;
            try {
                const account = await mutateAsync({
                    client_view: {
                        ...rest,
                        ...(pins ? { pinned_clients: pins.map((pin) => pin.id) } : {}),
                    },
                });
                if (save === lastSave) {
                    const saved = readClientView(account);
                    if (saved) context.setClientView(toClientViewSettings(saved));
                }
                // The staff profile page shows the same account.
                queryClient.setQueryData<ApiResponse<unknown>>(["staff-account"], (cached) =>
                    cached ? { ...cached, data: account } : cached,
                );
                return true;
            } catch {
                if (save === lastSave) context.setClientView(previous);
                return false;
            }
        },
        [context, canSave, mutateAsync, queryClient],
    );

    return { settings, save, canSave, isSaving: isPending };
}
