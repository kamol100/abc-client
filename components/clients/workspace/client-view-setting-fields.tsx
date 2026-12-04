"use client";

import { useTranslation } from "react-i18next";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useClientViewSettings } from "@/components/clients/workspace/use-client-view-settings";
import { cn } from "@/lib/utils";

const GROUPS = [
    { key: "list_layout", options: ["page", "tabs"] },
    { key: "button_style", options: ["icons", "labels"] },
] as const;

/**
 * Staff profile, "Account settings": how the client details page looks for this user.
 * Each choice is saved as soon as it is picked.
 */
export default function ClientViewSettingFields() {
    const { t } = useTranslation();
    const { settings, save, canSave, isSaving } = useClientViewSettings();

    if (!canSave) return null;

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
                        value={settings[group.key]}
                        disabled={isSaving}
                        aria-label={t(`client.workspace.settings.${group.key}`)}
                        className="flex flex-row flex-wrap gap-x-4 gap-y-2"
                        onValueChange={(value) => {
                            if (value === settings[group.key]) return;
                            if (group.key === "list_layout" && (value === "page" || value === "tabs")) {
                                void save({ list_layout: value });
                            }
                            if (group.key === "button_style" && (value === "icons" || value === "labels")) {
                                void save({ button_style: value });
                            }
                        }}
                    >
                        {group.options.map((option) => {
                            const id = `client-view-${group.key}-${option}`;
                            const label = t(`client.workspace.settings.${group.key}_${option}`);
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
