"use client";

import { Control, Controller, FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FieldShell, useFieldControl, useFieldId } from "@/components/form-builder/fields/field-shell";
import type { LabelProps } from "@/components/form-builder/types";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

type SegmentedOption = {
    /** Translation key. */
    label: string;
    value: string | number;
    disabled?: boolean;
};

type SegmentedFieldProps = {
    name: string;
    label?: LabelProps;
    options: SegmentedOption[];
    className?: string;
    control?: Control<FieldValues>;
};

/**
 * One choice out of two or three, drawn as buttons side by side in one bar. One is always
 * chosen: pressing the chosen button again keeps it. The form holds the option value as text.
 */
const SegmentedField: React.FC<SegmentedFieldProps> = ({ name, label, options, className, control: controlProp }) => {
    const { t } = useTranslation();
    const control = useFieldControl(controlProp);
    const id = useFieldId(name);

    return (
        <FieldShell name={name} label={label} className={cn("flex flex-col gap-1", className)}>
            <Controller
                name={name}
                control={control}
                render={({ field: { value, onChange } }) => (
                    <ToggleGroup
                        type="single"
                        value={value == null ? "" : String(value)}
                        onValueChange={(next) => next && onChange(next)}
                        aria-label={label?.labelText ? t(label.labelText) : undefined}
                        className="h-9 w-full gap-1 rounded-md bg-muted p-1"
                    >
                        {options.map((option) => (
                            <ToggleGroupItem
                                key={option.value}
                                id={`${id}-${option.value}`}
                                value={String(option.value)}
                                disabled={option.disabled}
                                className={cn(
                                    "h-7 min-w-0 flex-1 rounded-sm px-2 text-sm text-muted-foreground hover:bg-background/60 hover:text-foreground",
                                    "data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm"
                                )}
                            >
                                <span className="truncate">{t(option.label)}</span>
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                )}
            />
        </FieldShell>
    );
};

export default SegmentedField;
