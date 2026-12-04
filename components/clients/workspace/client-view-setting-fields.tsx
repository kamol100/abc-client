"use client";

import { useTranslation } from "react-i18next";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useClientViewSettings } from "@/components/clients/workspace/use-client-view-settings";
import { CLIENT_VIEW_MODES, isClientViewMode } from "@/components/clients/view-mode/client-view-mode";
import { useClientViewMode } from "@/components/clients/view-mode/use-client-view-mode";
import type { ClientViewAccountSettings } from "@/types/app";
import { cn } from "@/lib/utils";

type Group = {
    key: "open_mode" | "list_layout" | "button_style";
    options: readonly string[];
    /** The translation key of an option's name. */
    optionLabel: (option: string) => string;
};

const GROUPS: Group[] = [
    {
        key: "open_mode",
        options: CLIENT_VIEW_MODES,
        optionLabel: (mode) => `settings.options.client_view_open_mode_${mode}`,
    },
    {
        key: "list_layout",
        options: ["page", "tabs"],
        optionLabel: (option) => `client.workspace.settings.list_layout_${option}`,
    },
    {
        key: "button_style",
        options: ["icons", "labels"],
        optionLabel: (option) => `client.workspace.settings.button_style_${option}`,
    },
];

/** The saved value for a picked option, or null when the option is not one of the group's. */
function toPatch(key: Group["key"], value: string): Partial<ClientViewAccountSettings> | null {
    if (key === "open_mode") return isClientViewMode(value) ? { open_mode: value } : null;
    if (key === "list_layout") return value === "page" || value === "tabs" ? { list_layout: value } : null;
    return value === "icons" || value === "labels" ? { button_style: value } : null;
}

/**
 * Staff profile, "Account settings": how this user opens a client and how the client details page looks.
 * Each choice is saved as soon as it is picked. "Open client view in" shows the mode in use now: until the
 * user picks one, that is the company's setting.
 */
export default function ClientViewSettingFields() {
    const { t } = useTranslation();
    const { settings, save, canSave, isSaving } = useClientViewSettings();
    const openMode = useClientViewMode();

    if (!canSave) return null;

    const current: Record<Group["key"], string> = {
        open_mode: openMode,
        list_layout: settings.list_layout,
        button_style: settings.button_style,
    };

    return (
        <div className={cn("divide-y divide-border border-t", isSaving && "opacity-60")} aria-busy={isSaving}>
            {GROUPS.map((group) => (
                <div key={group.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                    <span className="text-sm text-foreground">
                        {t(`client.workspace.settings.${group.key}`)}
                        <span className="px-2 text-muted-foreground" aria-hidden>
                            :
                        </span>
                    </span>
                    <RadioGroup
                        value={current[group.key]}
                        disabled={isSaving}
                        aria-label={t(`client.workspace.settings.${group.key}`)}
                        className="flex flex-row flex-wrap gap-x-4 gap-y-2"
                        onValueChange={(value) => {
                            if (value === current[group.key]) return;
                            const patch = toPatch(group.key, value);
                            if (patch) void save(patch);
                        }}
                    >
                        {group.options.map((option) => {
                            const id = `client-view-${group.key}-${option}`;
                            const label = t(group.optionLabel(option));
                            return (
                                <label
                                    key={option}
                                    htmlFor={id}
                                    className={cn(
                                        "flex cursor-pointer items-center gap-2 text-sm text-foreground",
                                        isSaving && "cursor-not-allowed",
                                    )}
                                >
                                    <RadioGroupItem id={id} value={option} disabled={isSaving} aria-label={label} />
                                    {label}
                                </label>
                            );
                        })}
                    </RadioGroup>
                </div>
            ))}
        </div>
    );
}
